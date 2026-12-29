import "@fontsource-variable/inter/index.css";
import "./style.css";
export const metadata = { title: "EDMO 360 Campaign Planner" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
