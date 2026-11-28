/**
 * A bordered note in lab prose. `kind="todo"` marks sections the student
 * still has to fill with their own results, so drafts are never mistaken
 * for finished work.
 */
export function Callout({ kind = "note", children }: { kind?: "note" | "todo"; children: React.ReactNode }) {
  const todo = kind === "todo";
  return (
    <div className={`border-l py-1 pl-4 ${todo ? "border-accent" : "border-mute-2"}`}>
      <p className={`t-label mb-1 ${todo ? "" : "!text-mute-2"}`}>{todo ? "To be completed" : "Note"}</p>
      <div className="t-body !text-mute-2">{children}</div>
    </div>
  );
}
