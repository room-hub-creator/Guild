import { ArrowLeft, ShieldAlert } from 'lucide-react';
import { Link } from 'react-router-dom';
import { UrsuCrest } from '../components/UrsuCrest.tsx';

export function UnauthorizedPage() {
  return (
    <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-5">
        <div className="flex justify-center">
          <UrsuCrest className="w-11 h-11" />
        </div>
        <div className="w-12 h-12 rounded-xl bg-red-50 text-red-700 flex items-center justify-center mx-auto">
          <ShieldAlert className="w-6 h-6" />
        </div>
        <div className="space-y-2">
          <p className="font-mono text-xs font-semibold text-red-700">403 · ACCESS DENIED</p>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            Insufficient Permissions
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            Your account does not have administrative clearance to view or modify this resource.
            All access checks are enforced by the URSU Rukara Campus server.
          </p>
        </div>
        <Link
          to="/"
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#0B3B6F] hover:bg-[#082D56] rounded-lg transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Return to Campus Dashboard</span>
        </Link>
      </div>
    </div>
  );
}
