import { redirect } from "next/navigation";
import { getSettings } from "@/lib/data";
import { StartForm } from "./StartForm";

export const metadata = { title: "Get started · Family Expenses" };

export default async function StartPage() {
  if (await getSettings()) redirect("/");
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-5 py-10">
      <h1 className="font-heading text-4xl font-bold tracking-tight text-primary">Family Expenses</h1>
      <p className="mt-3 text-base text-muted-foreground">
        One shared record of what the family spends. Add your family name and the people who will record expenses.
      </p>
      <StartForm />
    </main>
  );
}
