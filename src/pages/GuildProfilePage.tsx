import {
  ArrowLeft,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  GraduationCap,
  Mail,
  MapPin,
  Phone,
  XCircle,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Avatar } from '../components/Avatar.tsx';
import { PortalLayout } from '../layouts/PortalLayout.tsx';
import { directoryService } from '../services/directoryService.ts';
import type { GuildCouncilMember } from '../types/index.ts';
import { formatDateOnly, safeMailtoHref, safeTelHref } from '../utils/formatters.ts';

export function GuildProfilePage() {
  const { id } = useParams<{ id: string }>();
  const [member, setMember] = useState<GuildCouncilMember | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    let active = true;
    directoryService
      .getGuildCouncilMember(id)
      .then((data) => {
        if (active) setMember(data);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Profile not found.');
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
      title={member ? member.full_name : 'Guild Council Profile'}
      breadcrumb="Guild Council / Profile"
    >
      <div className="space-y-6">
        <Link
          to="/guild-council"
          className="inline-flex items-center gap-2 text-sm font-medium text-[#0B3B6F] hover:underline"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Guild Council Directory</span>
        </Link>

        {loading ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-8 animate-pulse space-y-6">
            <div className="flex flex-col sm:flex-row gap-6">
              <div className="w-32 h-32 rounded-xl bg-slate-100" />
              <div className="flex-1 space-y-3">
                <div className="h-6 bg-slate-100 rounded w-1/3" />
                <div className="h-4 bg-slate-100 rounded w-1/4" />
                <div className="h-4 bg-slate-100 rounded w-1/2" />
              </div>
            </div>
          </div>
        ) : error || !member ? (
          <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
            <p className="text-base font-semibold text-slate-900">
              {error || 'Guild Council profile could not be found.'}
            </p>
            <Link
              to="/guild-council"
              className="mt-4 inline-block px-4 py-2 text-sm font-medium text-white bg-[#0B3B6F] rounded-lg"
            >
              Return to Directory
            </Link>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Profile Header */}
            <section className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div className="flex flex-col sm:flex-row sm:items-center gap-6">
                  <Avatar src={member.photo_url} name={member.full_name} size="xl" />
                  <div className="space-y-2">
                    <p className="text-sm font-semibold text-[#0B3B6F]">{member.position}</p>
                    <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
                      {member.full_name}
                    </h2>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                      <span className="inline-flex items-center gap-1 font-medium text-slate-700">
                        {member.status === 'active' ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                        ) : (
                          <XCircle className="w-3.5 h-3.5 text-amber-700" />
                        )}
                        {member.status === 'active' ? 'Active Mandate' : 'Inactive'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>Academic Year {member.academic_year}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono">{member.office_number}</span>
                      {member.is_sample_data && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-amber-800 font-medium">Sample Placeholder</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 shrink-0">
                  <a
                    href={safeTelHref(member.phone)}
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#0B3B6F] hover:bg-[#082D56] rounded-lg transition-colors whitespace-nowrap"
                  >
                    <Phone className="w-4 h-4" />
                    <span>Call Leader</span>
                  </a>
                  <a
                    href={safeMailtoHref(member.email)}
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
                  >
                    <Mail className="w-4 h-4" />
                    <span>Send Email</span>
                  </a>
                </div>
              </div>
            </section>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Contact & Office Details */}
              <section className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
                <h3 className="font-display text-base font-semibold text-slate-900 pb-3 border-b border-slate-100">
                  Contact & Office Information
                </h3>

                <dl className="space-y-4 text-sm">
                  <div className="flex items-start gap-3">
                    <Phone className="w-4 h-4 text-[#0B3B6F] shrink-0 mt-0.5" />
                    <div>
                      <dt className="text-xs text-slate-500">Phone Number</dt>
                      <dd className="font-medium text-slate-900 tabular-nums mt-0.5">
                        <a href={safeTelHref(member.phone)} className="hover:underline">
                          {member.phone}
                        </a>
                      </dd>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <Mail className="w-4 h-4 text-[#0B3B6F] shrink-0 mt-0.5" />
                    <div>
                      <dt className="text-xs text-slate-500">Official Email</dt>
                      <dd className="font-medium text-slate-900 break-all mt-0.5">
                        <a href={safeMailtoHref(member.email)} className="hover:underline">
                          {member.email}
                        </a>
                      </dd>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <Building2 className="w-4 h-4 text-[#0B3B6F] shrink-0 mt-0.5" />
                    <div>
                      <dt className="text-xs text-slate-500">Office Number</dt>
                      <dd className="font-mono font-medium text-slate-900 mt-0.5">
                        {member.office_number}
                      </dd>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <MapPin className="w-4 h-4 text-[#0B3B6F] shrink-0 mt-0.5" />
                    <div>
                      <dt className="text-xs text-slate-500">Office Location</dt>
                      <dd className="text-slate-700 mt-0.5">{member.office_location}</dd>
                    </div>
                  </div>

                  {member.working_hours && (
                    <div className="flex items-start gap-3">
                      <Clock className="w-4 h-4 text-[#0B3B6F] shrink-0 mt-0.5" />
                      <div>
                        <dt className="text-xs text-slate-500">Office Hours / Availability</dt>
                        <dd className="text-slate-700 mt-0.5 tabular-nums">
                          {member.working_hours}
                        </dd>
                      </div>
                    </div>
                  )}

                  {member.department && (
                    <div className="flex items-start gap-3">
                      <GraduationCap className="w-4 h-4 text-[#0B3B6F] shrink-0 mt-0.5" />
                      <div>
                        <dt className="text-xs text-slate-500">Faculty / Department</dt>
                        <dd className="text-slate-700 mt-0.5">{member.department}</dd>
                      </div>
                    </div>
                  )}

                  <div className="flex items-start gap-3">
                    <Calendar className="w-4 h-4 text-[#0B3B6F] shrink-0 mt-0.5" />
                    <div>
                      <dt className="text-xs text-slate-500">Date Appointed</dt>
                      <dd className="text-slate-700 mt-0.5 tabular-nums">
                        {formatDateOnly(member.date_appointed)}
                      </dd>
                    </div>
                  </div>
                </dl>
              </section>

              {/* Biography & Responsibilities */}
              <section className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6 space-y-6">
                <div>
                  <h3 className="font-display text-base font-semibold text-slate-900 pb-3 border-b border-slate-100">
                    Biography
                  </h3>
                  <p className="text-sm text-slate-700 leading-relaxed mt-3">{member.biography}</p>
                </div>

                <div>
                  <h3 className="font-display text-base font-semibold text-slate-900 pb-3 border-b border-slate-100">
                    Main Responsibilities
                  </h3>
                  <ul className="mt-3 space-y-2.5">
                    {member.responsibilities.map((item, idx) => (
                      <li key={idx} className="flex items-start gap-3 text-sm text-slate-700">
                        <span className="font-mono text-xs font-semibold text-[#0B3B6F] mt-0.5 tabular-nums">
                          {String(idx + 1).padStart(2, '0')}.
                        </span>
                        <span className="leading-relaxed">{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {member.specific_duties && member.specific_duties.length > 0 && (
                  <div>
                    <h3 className="font-display text-base font-semibold text-slate-900 pb-3 border-b border-slate-100">
                      Specific Operational Duties
                    </h3>
                    <ul className="mt-3 space-y-2">
                      {member.specific_duties.map((duty, idx) => (
                        <li key={idx} className="flex items-start gap-2.5 text-sm text-slate-600">
                          <span aria-hidden="true" className="text-[#C5962C] font-bold">
                            —
                          </span>
                          <span>{duty}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </section>
            </div>
          </div>
        )}
      </div>
    </PortalLayout>
  );
}
