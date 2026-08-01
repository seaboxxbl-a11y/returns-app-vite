import type { CustomerProfile } from "../models/Customer360Types";
import { formatMoney } from "../utils/format";

type Props = { profile: CustomerProfile };

export default function CustomerProfileSection({ profile }: Props) {
  return (
    <div className="c360-card">
      <h2 className="text-lg font-semibold text-slate-50">{profile.customerName}</h2>
      <p className="text-xs text-slate-500">
        {profile.customerCode} · Sales Rep {profile.salesRepresentative}
      </p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <span className="c360-label">Credit limit</span>
          <p className="text-sm tabular-nums">{formatMoney(profile.creditLimit)}</p>
        </div>
        <div>
          <span className="c360-label">Outstanding</span>
          <p className="text-sm tabular-nums">
            {formatMoney(profile.outstandingBalance)}
          </p>
        </div>
        <div>
          <span className="c360-label">Account status</span>
          <p className="text-sm capitalize">{profile.accountStatus}</p>
        </div>
        <div>
          <span className="c360-label">Contact</span>
          <p className="text-sm">{profile.contactName ?? "—"}</p>
          <p className="text-xs text-slate-500">{profile.email}</p>
          <p className="text-xs text-slate-500">{profile.phone}</p>
        </div>
      </div>
      {profile.deliveryAddress?.length ? (
        <div className="mt-3">
          <span className="c360-label">Delivery address</span>
          <p className="text-sm text-slate-300">
            {profile.deliveryAddress.join(", ")}
          </p>
        </div>
      ) : null}
    </div>
  );
}
