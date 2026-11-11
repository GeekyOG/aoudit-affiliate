import { ReactNode } from "react";
import { Handshake } from "lucide-react";

export default function AuthCard({ title, subtitle, children, footer }: { title: string; subtitle: string; children: ReactNode; footer?: ReactNode }) {
  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">
        <div className="mb-8 flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white">
            <Handshake size={16} />
          </div>
          <span className="text-sm font-semibold">aoudit Partners</span>
        </div>
        <h1 className="text-2xl font-bold">{title}</h1>
        <p className="mt-1.5 text-sm text-gray-500">{subtitle}</p>
        <div className="mt-8">{children}</div>
        {footer && <div className="mt-6 text-center text-sm text-gray-500">{footer}</div>}
      </div>
    </div>
  );
}
