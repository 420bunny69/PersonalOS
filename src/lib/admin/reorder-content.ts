export interface OrderedContentRow {
  id: string;
  display_order: number;
}

export async function moveOrderedContent<T extends OrderedContentRow>(
  rows: readonly T[],
  rowId: string,
  direction: "up" | "down",
  persistOrder: (
    id: string,
    displayOrder: number
  ) => Promise<{ error: { code?: string } | null }>
): Promise<
  | { success: true; changed: false }
  | {
      success: true;
      changed: true;
      previousOrder: number;
      newOrder: number;
    }
  | { success: false; error: string }
> {
  const currentIndex = rows.findIndex(({ id }) => id === rowId);
  if (currentIndex < 0) {
    return { success: false, error: "The item is no longer in this list." };
  }
  const neighborIndex = currentIndex + (direction === "up" ? -1 : 1);
  if (neighborIndex < 0 || neighborIndex >= rows.length) {
    return { success: true, changed: false };
  }

  const ordered = [...rows];
  const [current] = ordered.splice(currentIndex, 1);
  ordered.splice(neighborIndex, 0, current);
  const changed: Array<{ id: string; previousOrder: number }> = [];
  for (let index = 0; index < ordered.length; index += 1) {
    const row = ordered[index];
    if (row.display_order === index) continue;
    const { error } = await persistOrder(row.id, index);
    if (error) {
      console.error("[admin/content] Reorder update failed", {
        code: error.code,
        rowId: row.id,
      });
      let rollbackFailed = false;
      for (const updated of changed.reverse()) {
        const rollback = await persistOrder(
          updated.id,
          updated.previousOrder
        );
        if (rollback.error) {
          rollbackFailed = true;
          console.error("[admin/content] Reorder rollback failed", {
            code: rollback.error.code,
            rowId: updated.id,
          });
        }
      }
      return {
        success: false,
        error: rollbackFailed
          ? "The order could not be saved or restored. Refresh and check this list."
          : "The order could not be saved. The original order was restored.",
      };
    }
    changed.push({ id: row.id, previousOrder: row.display_order });
  }

  return {
    success: true,
    changed: true,
    previousOrder: currentIndex,
    newOrder: neighborIndex,
  };
}
