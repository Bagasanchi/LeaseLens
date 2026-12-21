// Readable messages for Supabase sign-in errors, in Mongolian and English.
type Text = (mn: string, en: string) => string;
type AuthError = { code?: string; message?: string; status?: number } | null | undefined;

export const MIN_PASSWORD = 8;

export function authMessage(error: AuthError, t: Text): string {
  switch (error?.code) {
    case "invalid_credentials":
      return t("Имэйл эсвэл нууц үг буруу байна.", "The email or password is wrong.");
    case "email_not_confirmed":
      return t("Имэйлээ эхлээд баталгаажуулна уу. Бүртгүүлэх үед илгээсэн холбоосыг нээнэ үү.", "Confirm your email first: open the link we sent when you signed up.");
    case "user_already_exists":
    case "email_exists":
      return t("Энэ имэйлээр бүртгэл аль хэдийн байна. Нэвтэрнэ үү, эсвэл нууц үгээ сэргээнэ үү.", "An account with this email already exists. Sign in, or reset your password.");
    case "weak_password":
      return t("Нууц үг хэт сул эсвэл өмнө нь задарсан нууц үгийн жагсаалтад байна. Өөр нууц үг сонгоно уу.", "That password is too weak or has appeared in a data leak. Choose another one.");
    case "same_password":
      return t("Шинэ нууц үг хуучнаасаа өөр байх ёстой.", "The new password must be different from the old one.");
    case "over_email_send_rate_limit":
      return t("Имэйл илгээх хязгаарт хүрлээ. Хэсэг хүлээгээд дахин оролдоно уу.", "Too many emails have been sent. Wait a while and try again.");
    case "over_request_rate_limit":
      return t("Хэт олон оролдлого хийлээ. Хэсэг хүлээгээд дахин оролдоно уу.", "Too many attempts. Wait a little and try again.");
    case "mfa_verification_failed":
      return t("Код буруу эсвэл хугацаа нь дууссан. Апп дээрх шинэ кодыг оруулна уу.", "The code is wrong or expired. Enter the current code from your app.");
    case "reauthentication_needed":
      return t("Нууц үг солихын тулд дахин нэвтэрнэ үү.", "Sign in again to change your password.");
    case "insufficient_aal":
      return t("Эхлээд хоёр шаттай баталгаажуулалтын кодоо оруулна уу.", "Enter your two-step verification code first.");
    default:
      return error?.message || t("Алдаа гарлаа. Дахин оролдоно уу.", "Something went wrong. Try again.");
  }
}
