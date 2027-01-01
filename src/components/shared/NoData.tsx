import Image from "next/image";

/** The box shown in place of a list that has nothing in it. */
export function NoData({ children = "No Data Found" }: { children?: string }) {
  return (
    <div className="rounded-[10px] border border-line/60 bg-card p-[25px] text-center">
      <Image src="/images/pages/no-data.svg" alt="" width={50} height={50} className="mx-auto mb-5" />
      <p className="text-base/[24px] font-medium text-primary">{children}</p>
    </div>
  );
}
