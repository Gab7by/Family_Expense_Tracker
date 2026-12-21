import { notFound } from "next/navigation";
import { ExpenseForm } from "@/components/ExpenseForm";
import { getExpense, listCategories, listMembers } from "@/lib/data";
import { todayInAccra } from "@/lib/periods";
import { categoriesForForm } from "@/lib/schemas";

export const metadata = { title: "Edit expense · Family Expenses" };

export default async function EditExpensePage({ params }: PageProps<"/expenses/[id]/edit">) {
  const { id } = await params;
  const expense = await getExpense(id);
  if (!expense || expense.deletedAt) notFound();
  const [allCategories, allMembers] = await Promise.all([
    listCategories({ includeArchived: true }),
    listMembers({ includeHidden: true }),
  ]);
  const members = allMembers.filter((m) => m.active || m.id === expense.purchasedBy);
  return (
    <div className="mx-auto max-w-xl">
      <h1 className="mb-6 font-heading text-3xl font-bold tracking-tight">Edit expense</h1>
      <ExpenseForm
        mode="edit"
        expense={expense}
        categories={categoriesForForm(allCategories, expense.categoryId)}
        members={members}
        today={todayInAccra()}
      />
    </div>
  );
}
