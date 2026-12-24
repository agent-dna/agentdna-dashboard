import type { Metadata } from "next";
import { Suspense } from "react";

import { getApp } from "@/lib/api/apps";

import { ChosenApp } from "../_components/chosen-app";

/** `name` is the app's ID, its base URL: names aren't unique. */
type Props = PageProps<"/apps/[name]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const app = await getApp(decodeURIComponent((await params).name));
  return { title: app.ok ? `${app.data.name} · Apps` : "Apps" };
}

export default function AppPage({ params }: Props) {
  return (
    <Suspense>
      <NamedApp params={params} />
    </Suspense>
  );
}

async function NamedApp({ params }: Pick<Props, "params">) {
  return <ChosenApp id={decodeURIComponent((await params).name)} />;
}
