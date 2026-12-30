import "@fontsource-variable/plus-jakarta-sans";
import "./style.css";
export const metadata = {
  title: "PaaniLink | Water tanker service",
  description: "Book and manage water deliveries in Karachi.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
