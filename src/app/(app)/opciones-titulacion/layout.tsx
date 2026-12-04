import { requireUser } from "@/lib/current-user";

export default async function TitlingOptionsLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  await requireUser(["ADMIN"]);
  return children;
}
