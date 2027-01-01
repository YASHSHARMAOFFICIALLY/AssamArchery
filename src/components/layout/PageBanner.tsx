export function PageBanner({ title }: { title: string }) {
  return (
    <div className="banner-photo mx-[15px] mt-[13px] grid min-h-[100px] md:min-h-[120px] place-items-center rounded-[10px] bg-navy px-4 py-5 text-center text-white">
      <h1 className="font-heading text-xl/[32px] font-semibold md:text-[25px]/[40px]">{title}</h1>
    </div>
  );
}
