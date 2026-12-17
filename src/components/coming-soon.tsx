import { Card } from "@/components/ui/card";

export function ComingSoon({ feature, description }: { feature: string; description: string }) {
  return (
    <Card className="flex flex-col gap-2 border-dashed">
      <span className="w-fit rounded-full bg-violet/20 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-violet-soft">
        Em construção · {feature}
      </span>
      <p className="text-stone">{description}</p>
    </Card>
  );
}
