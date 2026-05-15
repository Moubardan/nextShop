
import { Toaster } from "sonner";
import "./globals.scss";
import Providers from "./Providers";
import Navbar from "../components/Navbar";

export default function RootLayout({ children }: { children: React.ReactNode }) {
    return (
        <html lang="en">
            <body>
                <Providers>
                    <Navbar />
                    {children}
                </Providers>
                <Toaster richColors position="top-right" />
            </body>
        </html>
    );
}
