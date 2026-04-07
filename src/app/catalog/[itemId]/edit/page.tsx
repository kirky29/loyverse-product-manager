import { ItemEditor } from "@/components/catalog/ItemEditor";

export default async function EditCatalogPage({
  params,
}: {
  params: Promise<{ itemId: string }>;
}) {
  const { itemId } = await params;
  return <ItemEditor mode="edit" itemId={itemId} />;
}
