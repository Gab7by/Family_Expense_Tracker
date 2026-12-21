import { Download } from "lucide-react";
import { BudgetEditor } from "@/components/BudgetEditor";
import { CategoryManager } from "@/components/CategoryManager";
import { Panel } from "@/components/Panel";
import { RecentlyDeleted, type DeletedItem } from "@/components/RecentlyDeleted";
import { FamilyNameForm, ThemePicker } from "@/components/SettingsForms";
import { getSettings, listBudgets, listCategories, listExpenses, purgeDeletedOlderThan } from "@/lib/data";
import { formatGHS } from "@/lib/money";
import { deletedAgo, longDate } from "@/lib/periods";

export const metadata = { title: "Settings · Family Expenses" };

const KEEP_DELETED_DAYS = 30;

export default async function SettingsPage() {
  // Deleted expenses leave "Recently deleted" for good after 30 days. A failure here must not block Settings.
  await purgeDeletedOlderThan(KEEP_DELETED_DAYS).catch((e) => console.error("purge of old deleted expenses failed", e));

  const [settings, categories, budgets, deleted] = await Promise.all([
    getSettings(),
    listCategories({ includeArchived: true }),
    listBudgets(),
    listExpenses({ deleted: "only" }),
  ]);
  const catName = new Map(categories.map((c) => [c.id, c.name]));
  const now = new Date();
  const deletedItems: DeletedItem[] = deleted.map((e) => ({
    id: e.id,
    description: e.description,
    amount: formatGHS(e.amountPesewas),
    category: catName.get(e.categoryId) ?? "Unknown category",
    date: longDate(e.expenseDate),
    deletedAgo: deletedAgo(e.deletedAt!, now),
  }));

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
          An Excel file of every expense, with deleted ones on their own sheet. Keep a copy somewhere safe now and then.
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
