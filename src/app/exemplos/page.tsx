/** @generated Managed by Starter Toolkit. Do not edit manually. */
import { notFound } from "next/navigation";
import Screen from "@/features/examples/screens/examples.screen";
import { metadata as info } from "@/features/examples/metadata/examples.metadata";
export const metadata = process.env.NODE_ENV !== "development" ? {} : info;
export default function Page() {
  if (process.env.NODE_ENV !== "development") notFound();
  return <Screen />;
}
