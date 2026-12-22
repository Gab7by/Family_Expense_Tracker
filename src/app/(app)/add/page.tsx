import { ExpenseForm } from "@/components/ExpenseForm";
import { IncomeForm } from "@/components/IncomeForm";
import { TypeSwitch } from "@/components/TypeSwitch";
import { listCategories, listIncomeSources, listMembers } from "@/lib/data";
import { first } from "@/lib/history-params";
import { todayInAccra } from "@/lib/periods";

export async function generateMetadata({ searchParams }: PageProps<"/add">) {
  const income = first((await searchParams).type) === "income";
  return { title: `${income ? "Add income" : "Add expense"} · Family Expenses` };
}

export default async function AddPage({ searchParams }: PageProps<"/add">) {
  const income = first((await searchParams).type) === "income";
  const today = todayInAccra();
  const switcher = (
    <TypeSwitch
      label="What are you adding?"
      items={[
        { href: "/add", label: "Expense", current: !income },
        { href: "/add?type=income", label: "Income", current: income },
      ]}
    />
  );

  if (income) {
    const [sources, members] = await Promise.all([listIncomeSources(), listMembers()]);
    return (
      <div className="mx-auto max-w-xl">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <h1 className="font-heading text-3xl font-bold tracking-tight">Add income</h1>
          {switcher}
        </div>
        <IncomeForm key="income" mode="create" sources={sources} members={members} today={today} />
      </div>
    );
  }

  const [categories, members] = await Promise.all([listCategories(), listMembers()]);
  return (
    <div className="mx-auto max-w-xl">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-heading text-3xl font-bold tracking-tight">Add expense</h1>
        {switcher}
      </div>
      <ExpenseForm key="expense" mode="create" categories={categories} members={members} today={today} />
    </div>
  );
}
