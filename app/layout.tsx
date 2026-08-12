import type { ReactNode } from "react";
import "./globals.css";

export const metadata = {
  title: "Friendly Learning Chat",
  description: "A child-friendly chat interface powered by Anthropic and Supabase.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
