type SectionHeadingProps = {
  eyebrow: string;
  title: string;
};

export function SectionHeading({ eyebrow, title }: SectionHeadingProps) {
  return (
    <div className="text-center font-heading uppercase">
      <p className="inline-block rounded-full bg-card px-4 py-2 text-sm/[21px] font-semibold tracking-[2px] text-brand-red shadow-soft">
        {eyebrow}
      </p>
      <h2 className="mt-4 text-lg/[26px] font-bold text-primary md:text-[30px]/[40px]">{title}</h2>
    </div>
  );
}
