import { redirect } from "next/navigation";

// The camera screen at "/" replaced the old upload page.
export default function Upload() {
  redirect("/");
}
