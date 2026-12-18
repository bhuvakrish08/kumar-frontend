export default function Loading() {
  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4 text-[#64748B]">
      <div className="w-10 h-10 rounded-full border-[3px] border-[#E2E8F0] border-t-[#0F2A4A] animate-spin" />
      <p className="text-[15px] font-medium">Loading content...</p>
    </div>
  );
}
