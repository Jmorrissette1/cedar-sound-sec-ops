import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
	title: "Cedar Sound | Security Operations",
	description:
		"A portfolio lab for enterprise security and infrastructure operations.",
};
export default function RootLayout({
	children,
}: Readonly<{ children: React.ReactNode }>) {
	return (
		<html lang="en">
			<body>{children}</body>
		</html>
	);
}
