import ReviewForm from "./ReviewForm";

export default function CheckNewPage() {
  return <ReviewForm url={process.env.SUPABASE_URL} publicKey={process.env.SUPABASE_PUBLISHABLE_KEY} />;
}
