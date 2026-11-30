import { redirect } from "next/navigation";
import { intakeEnabled, intakeLimitMiB } from "@/lib/intake";
import IntakeForm from "../check/new/IntakeForm";

export const dynamic = "force-dynamic";

export default function CheckNewPage() {
  if (!intakeEnabled()) redirect("/check/sample");
  return <IntakeForm url={process.env.SUPABASE_URL!} publishableKey={process.env.SUPABASE_PUBLISHABLE_KEY!} limitMiB={intakeLimitMiB()} />;
}
