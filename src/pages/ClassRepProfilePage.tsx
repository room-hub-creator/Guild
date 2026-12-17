import {
  ArrowLeft,
  Building2,
  CheckCircle2,
  GraduationCap,
  Layers,
  Mail,
  Phone,
  Users,
  XCircle,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Avatar } from '../components/Avatar.tsx';
import { PortalLayout } from '../layouts/PortalLayout.tsx';
import { directoryService } from '../services/directoryService.ts';
import type { ClassRepresentative } from '../types/index.ts';
import { formatLevelLabel, safeMailtoHref, safeTelHref } from '../utils/formatters.ts';

export function ClassRepProfilePage() {
  const { id } = useParams<{ id: string }>();
  const [rep, setRep] = useState<ClassRepresentative | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    let active = true;
    directoryService
      .getClassRep(id)
      .then((data) => {
        if (active) setRep(data);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Representative not found.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  return (
    <PortalLayout
      title={rep ? rep.full_name : 'Class Representative Profile'}
      breadcrumb="Class Representatives / Profile"
    >
      <div className="space-y-6">
        <Link
          to="/class-representatives"
          className="inline-flex items-center gap-2 text-sm font-medium text-[#0B3B6F] hover:underline"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Class Representatives</span>
        </Link>

        {loading ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-8 animate-pulse space-y-4">
            <div className="w-32 h-32 rounded-xl bg-slate-100" />
            <div className="h-6 bg-slate-100 rounded w-1/3" />
          </div>
        ) : error || !rep ? (
          <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
            <p className="text-base font-semibold text-slate-900">
              {error || 'Class Representative profile could not be found.'}
            </p>
            <Link
              to="/class-representatives"
              className="mt-4 inline-block px-4 py-2 text-sm font-medium text-white bg-[#0B3B6F] rounded-lg"
            >
              Return to Class Representatives
            </Link>
          </div>
        ) : (
          <div className="space-y-6">
            <section className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div className="flex flex-col sm:flex-row sm:items-center gap-6">
                  <Avatar src={rep.photo_url} name={rep.full_name} size="xl" />
                  <div className="space-y-2">
                    <p className="text-sm font-semibold text-[#0B3B6F]">
                      {formatLevelLabel(rep.level)} Class Representative
                    </p>
                    <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
                      {rep.full_name}
                    </h2>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                      <span className="inline-flex items-center gap-1 font-medium text-slate-700">
                        {rep.status === 'active' ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                        ) : (
                          <XCircle className="w-3.5 h-3.5 text-amber-700" />
                        )}
                        {rep.status === 'active' ? 'Active' : 'Inactive'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{rep.programme}</span>
                      <span aria-hidden="true">·</span>
                      <span>{rep.class_group}</span>
                      <span aria-hidden="true">·</span>
                      <span>Academic Year {rep.academic_year}</span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 shrink-0">
                  <a
                    href={safeTelHref(rep.phone)}
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#0B3B6F] hover:bg-[#082D56] rounded-lg transition-colors whitespace-nowrap"
                  >
                    <Phone className="w-4 h-4" />
                    <span>Call Representative</span>
                  </a>
                  <a
                    href={safeMailtoHref(rep.email)}
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
                  >
                    <Mail className="w-4 h-4" />
                    <span>Send Email</span>
                  </a>
                </div>
              </div>
            </section>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <section className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
                <h3 className="font-display text-base font-semibold text-slate-900 pb-3 border-b border-slate-100">
                  Academic & Contact Details
                </h3>

                <dl className="space-y-4 text-sm">
                  <div className="flex items-start gap-3">
                    <Layers className="w-4 h-4 text-[#0B3B6F] shrink-0 mt-0.5" />
                    <div>
                      <dt className="text-xs text-slate-500">Academic Level</dt>
                      <dd className="font-medium text-slate-900 mt-0.5">
                        {formatLevelLabel(rep.level)}
                      </dd>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <GraduationCap className="w-4 h-4 text-[#0B3B6F] shrink-0 mt-0.5" />
                    <div>
                      <dt className="text-xs text-slate-500">Programme</dt>
                      <dd className="text-slate-800 mt-0.5">{rep.programme}</dd>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <Users className="w-4 h-4 text-[#0B3B6F] shrink-0 mt-0.5" />
                    <div>
                      <dt className="text-xs text-slate-500">Class / Group</dt>
                      <dd className="text-slate-800 mt-0.5">{rep.class_group}</dd>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <Phone className="w-4 h-4 text-[#0B3B6F] shrink-0 mt-0.5" />
                    <div>
                      <dt className="text-xs text-slate-500">Phone Number</dt>
                      <dd className="font-medium text-slate-900 tabular-nums mt-0.5">
                        <a href={safeTelHref(rep.phone)} className="hover:underline">
                          {rep.phone}
                        </a>
                      </dd>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <Mail className="w-4 h-4 text-[#0B3B6F] shrink-0 mt-0.5" />
                    <div>
                      <dt className="text-xs text-slate-500">Email Address</dt>
                      <dd className="font-medium text-slate-900 break-all mt-0.5">
                        <a href={safeMailtoHref(rep.email)} className="hover:underline">
                          {rep.email}
                        </a>
                      </dd>
                    </div>
                  </div>

                  {rep.office_number && (
                    <div className="flex items-start gap-3">
                      <Building2 className="w-4 h-4 text-[#0B3B6F] shrink-0 mt-0.5" />
                      <div>
                        <dt className="text-xs text-slate-500">Assigned Desk / Office</dt>
                        <dd className="font-mono text-slate-800 mt-0.5">{rep.office_number}</dd>
                      </div>
                    </div>
                  )}
                </dl>
              </section>

              <section className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6 space-y-6">
                <div>
                  <h3 className="font-display text-base font-semibold text-slate-900 pb-3 border-b border-slate-100">
                    Biography
                  </h3>
                  <p className="text-sm text-slate-700 leading-relaxed mt-3">{rep.biography}</p>
                </div>

                <div>
                  <h3 className="font-display text-base font-semibold text-slate-900 pb-3 border-b border-slate-100">
                    Class Representative Responsibilities
                  </h3>
                  <ul className="mt-3 space-y-2.5">
                    {rep.responsibilities.map((item, idx) => (
                      <li key={idx} className="flex items-start gap-3 text-sm text-slate-700">
                        <span className="font-mono text-xs font-semibold text-[#0B3B6F] mt-0.5 tabular-nums">
                          {String(idx + 1).padStart(2, '0')}.
                        </span>
                        <span className="leading-relaxed">{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </section>
            </div>
          </div>
        )}
      </div>
    </PortalLayout>
  );
}
