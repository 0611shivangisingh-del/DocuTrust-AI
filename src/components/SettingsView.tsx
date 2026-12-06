import {
  CheckCircle2,
  Database,
  Globe,
  Lock,
  ShieldCheck,
  User as UserIcon,
} from 'lucide-react';
import { formatFileSize } from '../utils/documentLogic';
import type { AppLanguage, DocumentRecord, User } from '../types';

interface SettingsViewProps {
  user: User;
  documents: DocumentRecord[];
  appLanguage: AppLanguage;
  onChangeAppLanguage: (language: AppLanguage) => void;
}

export function SettingsView({
  user,
  documents,
  appLanguage,
  onChangeAppLanguage,
}: SettingsViewProps) {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#20213A]">
          Settings & Security Architecture
        </h1>
        <p className="text-sm text-[#898BA2] mt-1">
          Configure multilingual defaults, inspect document security controls, and review the MongoDB migration blueprint.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Multilingual Preferences */}
        <section className="lg:col-span-6 bg-white rounded-2xl border border-[#E9EAF3] p-6 shadow-[0_2px_10px_rgba(23,45,105,0.03)]">
          <div className="flex items-center gap-2.5 pb-4 border-b border-[#E9EAF3]">
            <Globe className="w-5 h-5 text-[#7165EE]" />
            <div>
              <h2 className="text-base font-bold text-[#20213A]">
                Multilingual Preferences
              </h2>
              <p className="text-xs text-[#898BA2]">
                Default language for Legal Processing, AI Assistant, and Simplify Documents.
              </p>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
            {(['English', 'Hindi'] as const).map((lang) => {
              const active = appLanguage === lang;
              return (
                <button
                  key={lang}
                  type="button"
                  onClick={() => onChangeAppLanguage(lang)}
                  aria-pressed={active}
                  className={`rounded-xl border p-4 text-left transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#7165EE]/8 border-[#7165EE] text-[#172D69]'
                      : 'bg-white border-[#E9EAF3] hover:bg-[#F7F8FC] text-[#20213A]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold">
                      {lang === 'English' ? 'English' : 'Hindi (हिन्दी)'}
                    </span>
                    {active && (
                      <CheckCircle2 className="w-4 h-4 text-[#7165EE]" />
                    )}
                  </div>
                  <p className="text-xs text-[#898BA2] mt-1">
                    {lang === 'English'
                      ? 'Plain-language legal explanations and citations in English.'
                      : 'Hindi explanations while preserving verbatim original legal terms.'}
                  </p>
                </button>
              );
            })}
          </div>
        </section>

        {/* Account & Session Isolation */}
        <section className="lg:col-span-6 bg-white rounded-2xl border border-[#E9EAF3] p-6 shadow-[0_2px_10px_rgba(23,45,105,0.03)]">
          <div className="flex items-center gap-2.5 pb-4 border-b border-[#E9EAF3]">
            <UserIcon className="w-5 h-5 text-[#7165EE]" />
            <div>
              <h2 className="text-base font-bold text-[#20213A]">
                Account & Session Protection
              </h2>
              <p className="text-xs text-[#898BA2]">
                Authenticated JWT session with strict per-user document isolation.
              </p>
            </div>
          </div>

          <dl className="mt-4 space-y-3 text-sm">
            <div className="flex items-center justify-between gap-4 py-1.5 border-b border-[#E9EAF3]">
              <dt className="text-xs text-[#898BA2]">Signed-in User</dt>
              <dd className="font-semibold text-[#20213A]">{user.name}</dd>
            </div>
            <div className="flex items-center justify-between gap-4 py-1.5 border-b border-[#E9EAF3]">
              <dt className="text-xs text-[#898BA2]">Email Address</dt>
              <dd className="text-[#20213A]">{user.email}</dd>
            </div>
            <div className="flex items-center justify-between gap-4 py-1.5 border-b border-[#E9EAF3]">
              <dt className="text-xs text-[#898BA2]">Token Handling</dt>
              <dd className="text-xs font-medium text-emerald-700">
                In-memory JWT Bearer (no localStorage exposure)
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4 py-1.5">
              <dt className="text-xs text-[#898BA2]">Access Scope</dt>
              <dd className="text-xs font-medium text-[#20213A]">
                Owner-verified documents, reports & chat histories
              </dd>
            </div>
          </dl>
        </section>
      </div>

      {/* Secure Document Storage Safeguards */}
      <section className="bg-white rounded-2xl border border-[#E9EAF3] p-6 shadow-[0_2px_10px_rgba(23,45,105,0.03)]">
        <div className="flex items-center gap-2.5 pb-4 border-b border-[#E9EAF3]">
          <ShieldCheck className="w-5 h-5 text-[#7165EE]" />
          <div>
            <h2 className="text-base font-bold text-[#20213A]">
              Secure Document Storage & File Integrity
            </h2>
            <p className="text-xs text-[#898BA2]">
              Active backend controls protecting uploaded files and preserving untouched originals.
            </p>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="rounded-xl bg-[#F7F8FC] border border-[#E9EAF3] p-4">
            <div className="flex items-center gap-2 text-sm font-bold text-[#172D69]">
              <Lock className="w-4 h-4 text-[#7165EE]" />
              <span>Magic-Byte & Size Checks</span>
            </div>
            <p className="text-xs text-[#20213A] mt-1.5 leading-relaxed">
              Uploads are verified against file header signatures (such as <code className="font-mono">%PDF-</code>) and a 15 MB ceiling before storage.
            </p>
          </div>

          <div className="rounded-xl bg-[#F7F8FC] border border-[#E9EAF3] p-4">
            <div className="flex items-center gap-2 text-sm font-bold text-[#172D69]">
              <ShieldCheck className="w-4 h-4 text-[#7165EE]" />
              <span>SHA-256 Fingerprints</span>
            </div>
            <p className="text-xs text-[#20213A] mt-1.5 leading-relaxed">
              Every uploaded file receives an immutable SHA-256 digest and UUID storage filename confined to the private uploads directory.
            </p>
          </div>

          <div className="rounded-xl bg-[#F7F8FC] border border-[#E9EAF3] p-4">
            <div className="flex items-center gap-2 text-sm font-bold text-[#172D69]">
              <CheckCircle2 className="w-4 h-4 text-[#7165EE]" />
              <span>Non-Destructive Highlights</span>
            </div>
            <p className="text-xs text-[#20213A] mt-1.5 leading-relaxed">
              Suspicious regions render as a visual overlay only. Original document bytes remain untouched and downloadable at any time.
            </p>
          </div>
        </div>

        {/* Stored Document Fingerprints */}
        {documents.length > 0 && (
          <div className="mt-5 overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E9EAF3] text-xs font-semibold text-[#898BA2]">
                  <th className="py-2.5 pr-4">Document</th>
                  <th className="py-2.5 px-3">Size</th>
                  <th className="py-2.5 px-3">Signature</th>
                  <th className="py-2.5 pl-3">SHA-256 Checksum</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E9EAF3] text-xs">
                {documents.slice(0, 8).map((doc) => (
                  <tr key={doc.id}>
                    <td className="py-2.5 pr-4 font-medium text-[#20213A] max-w-[240px] truncate">
                      {doc.name}
                    </td>
                    <td className="py-2.5 px-3 text-[#898BA2] tabular-nums whitespace-nowrap">
                      {formatFileSize(doc.size)}
                    </td>
                    <td className="py-2.5 px-3 text-emerald-700 font-medium whitespace-nowrap">
                      {doc.security?.magicBytesVerified ? 'Verified' : 'Checked'}
                    </td>
                    <td className="py-2.5 pl-3 font-mono text-[11px] text-[#898BA2]">
                      {doc.security?.sha256
                        ? `${doc.security.sha256.slice(0, 24)}…`
                        : 'Pending'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Transparent Storage & MongoDB Migration Architecture */}
      <section className="bg-white rounded-2xl border border-[#E9EAF3] p-6 shadow-[0_2px_10px_rgba(23,45,105,0.03)]">
        <div className="flex items-center gap-2.5 pb-4 border-b border-[#E9EAF3]">
          <Database className="w-5 h-5 text-[#7165EE]" />
          <div>
            <h2 className="text-base font-bold text-[#20213A]">
              Current Storage & Safe MongoDB Migration Plan
            </h2>
            <p className="text-xs text-[#898BA2]">
              Existing storage has been preserved to keep all working features intact.
            </p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 lg:grid-cols-2 gap-5 text-xs text-[#20213A]">
          <div className="rounded-xl bg-[#F7F8FC] border border-[#E9EAF3] p-4 space-y-2">
            <h3 className="text-sm font-bold text-[#172D69]">
              Current Active Storage
            </h3>
            <p className="leading-relaxed">
              Metadata, user accounts, AI reports, and per-document chat histories are currently stored in structured server-side memory maps (<code className="font-mono">usersById</code>, <code className="font-mono">documentsById</code>, <code className="font-mono">chatHistoryByUserDoc</code>), while original uploaded PDFs and text files reside on disk in a confined UUID upload directory.
            </p>
          </div>

          <div className="rounded-xl bg-[#F7F8FC] border border-[#E9EAF3] p-4 space-y-2">
            <h3 className="text-sm font-bold text-[#172D69]">
              Proposed MongoDB Migration Path
            </h3>
            <ul className="space-y-1.5 leading-relaxed list-disc pl-4">
              <li>
                Configure <code className="font-mono">MONGODB_URI</code> in server environment secrets and connect via Mongoose or the official <code className="font-mono">mongodb</code> driver.
              </li>
              <li>
                Map existing records directly to 3 indexed collections: <code className="font-mono">users</code> (unique email), <code className="font-mono">documents</code> (indexed by <code className="font-mono">userId</code> + <code className="font-mono">uploadedAt</code>), and <code className="font-mono">chat_histories</code> (compound index on <code className="font-mono">userId</code> + <code className="font-mono">documentId</code>).
              </li>
              <li>
                Store binary PDFs in MongoDB GridFS or private object storage while retaining SHA-256 digests and owner authorization checks.
              </li>
            </ul>
          </div>
        </div>
      </section>
    </div>
  );
}
