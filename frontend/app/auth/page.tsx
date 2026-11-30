import { redirect } from "next/navigation";

/** Preserve links to the auth section root while sending users to sign-in. */
export default function AuthIndexPage() {
  redirect("/auth/login");
}
