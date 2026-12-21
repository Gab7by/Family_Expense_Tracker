import { ExpenseForm } from "@/components/ExpenseForm";
import { listCategories, listMembers } from "@/lib/data";
import { todayInAccra } from "@/lib/periods";

export const metadata = { title: "Add expense · Family Expenses" };

export default async function AddPage() {
  const [categories, members] = await Promise.all([listCategories(), listMembers()]);
  return (
    <div className="mx-auto max-w-xl">
      <h1 className="mb-6 font-heading text-3xl font-bold tracking-tight">Add expense</h1>
      <ExpenseForm mode="create" categories={categories} members={members} today={todayInAccra()} />
    </div>
  );
}
