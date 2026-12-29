export function EventCardSkeleton({
  portrait = false,
}: {
  portrait?: boolean;
}) {
  return (
    <div aria-hidden="true" className="grid gap-3 motion-safe:animate-pulse">
      <div
        className={`rounded-2xl bg-[#e6dfef] ${portrait ? 'aspect-[4/5]' : 'aspect-[16/10]'}`}
      />
      <div className="h-5 w-4/5 rounded bg-[#e6dfef]" />
      <div className="h-4 w-3/5 rounded bg-[#e6dfef]" />
      <div className="h-4 w-1/2 rounded bg-[#e6dfef]" />
    </div>
  );
}
