import { Download } from "lucide-react";
import { BudgetEditor } from "@/components/BudgetEditor";
import { CategoryManager } from "@/components/CategoryManager";
import { OpeningBalanceForm } from "@/components/OpeningBalanceForm";
import { Panel } from "@/components/Panel";
import { RecentlyDeleted, type DeletedItem } from "@/components/RecentlyDeleted";
import { FamilyNameForm, ThemePicker } from "@/components/SettingsForms";
import { openingBalanceGuide } from "@/lib/balance";
import { allTimeIncomeTotal, allTimeTotal, getSettings, listBudgets, listCategories, listExpenses, listIncome, listIncomeSources, purgeDeletedOlderThan } from "@/lib/data";
import { formatGHS } from "@/lib/money";
import { deletedAgo, longDate } from "@/lib/periods";

export const metadata = { title: "Settings · Family Expenses" };

const KEEP_DELETED_DAYS = 30;

export default async function SettingsPage() {
  // Deleted expenses and income leave "Recently deleted" for good after 30 days. A failure here must not block Settings.
  await purgeDeletedOlderThan(KEEP_DELETED_DAYS).catch((e) => console.error("purge of old deleted entries failed", e));

  const [settings, categories, budgets, deleted, sources, deletedIncome, expensesRecorded, incomeRecorded] = await Promise.all([
    getSettings(),
    listCategories({ includeArchived: true }),
    listBudgets(),
    listExpenses({ deleted: "only" }),
    listIncomeSources({ includeArchived: true }),
    listIncome({ deleted: "only" }),
    allTimeTotal(),
    allTimeIncomeTotal(),
  ]);
  const guide = openingBalanceGuide(expensesRecorded, incomeRecorded);
  const sourceName = new Map(sources.map((c) => [c.id, c.name]));
  const catName = new Map(categories.map((c) => [c.id, c.name]));
  const now = new Date();
  const deletedEntries: { at: string; item: DeletedItem }[] = [
    ...deleted.map((e) => ({
      at: e.deletedAt!,
      item: {
        id: e.id,
        kind: "expense" as const,
        description: e.description,
        amount: formatGHS(e.amountPesewas),
        category: catName.get(e.categoryId) ?? "Unknown category",
        date: longDate(e.expenseDate),
        deletedAgo: deletedAgo(e.deletedAt!, now),
      },
    })),
    ...deletedIncome.map((i) => ({
      at: i.deletedAt!,
      item: {
        id: i.id,
        kind: "income" as const,
        description: i.description,
        amount: formatGHS(i.amountPesewas),
        category: sourceName.get(i.sourceId) ?? "Unknown source",
        date: longDate(i.receivedDate),
        deletedAgo: deletedAgo(i.deletedAt!, now),
      },
    })),
  ];
  // Newest deletion first, expenses and income together.
  const deletedItems = deletedEntries.sort((x, y) => y.at.localeCompare(x.at)).map((d) => d.item);

  return (
    <div className="space-y-5">
      <h1 className="font-heading text-3xl font-bold tracking-tight">Settings</h1>

      <Panel title="Family name">
        <FamilyNameForm initial={settings?.familyName ?? ""} />
      </Panel>

      <Panel title="Appearance">
        <ThemePicker />
      </Panel>

      <Panel title="Categories">
        <CategoryManager categories={categories} />
      </Panel>

      <Panel title="Opening balance">
        <p className="mb-3 text-sm text-muted-foreground">
          The money the family had before the first entry in this app. The balance on the dashboard starts from this amount, then adds every income entry and takes off every expense, whatever its date.
        </p>
        {guide && <p className="mb-3 text-sm text-muted-foreground">{guide}</p>}
        <OpeningBalanceForm initialPesewas={settings?.openingBalancePesewas ?? 0} />
      </Panel>

      <Panel title="Income sources">
        <CategoryManager categories={sources} kind="source" />
      </Panel>

      <div id="budgets" className="scroll-mt-20">
        <Panel title="Monthly budgets">
          <p className="mb-2 text-sm text-muted-foreground">Set a limit for any category and the dashboard shows how much is used. Leave a box empty for no budget.</p>
          <BudgetEditor categories={categories} budgets={budgets} />
        </Panel>
      </div>

      <Panel title="Recently deleted">
        <RecentlyDeleted items={deletedItems} />
      </Panel>

      <Panel title="Backup">
        <p className="mb-3 text-sm text-muted-foreground">
          An Excel file of every expense and income entry, with deleted ones on their own sheets and a summary of the balance. Keep a copy somewhere safe now and then.
        </p>
        <a
          href="/api/export?format=xlsx&scope=all"
          download
          className="inline-flex h-11 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90"
        >
          <Download className="size-4" aria-hidden /> Download full backup
        </a>
      </Panel>
    </div>
  );
}
