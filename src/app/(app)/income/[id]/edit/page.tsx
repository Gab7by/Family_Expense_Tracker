import { notFound } from "next/navigation";
import { IncomeForm } from "@/components/IncomeForm";
import { getIncome, listIncomeSources, listMembers } from "@/lib/data";
import { todayInAccra } from "@/lib/periods";
import { categoriesForForm } from "@/lib/schemas";

export const metadata = { title: "Edit income · Family Expenses" };

export default async function EditIncomePage({ params }: PageProps<"/income/[id]/edit">) {
  const { id } = await params;
  const income = await getIncome(id);
  if (!income || income.deletedAt) notFound();
  const [allSources, allMembers] = await Promise.all([listIncomeSources({ includeArchived: true }), listMembers({ includeHidden: true })]);
  const members = allMembers.filter((m) => m.active || m.id === income.receivedBy);
  return (
    <div className="mx-auto max-w-xl">
      <h1 className="mb-6 font-heading text-3xl font-bold tracking-tight">Edit income</h1>
      <IncomeForm mode="edit" income={income} sources={categoriesForForm(allSources, income.sourceId)} members={members} today={todayInAccra()} />
    </div>
  );
}
