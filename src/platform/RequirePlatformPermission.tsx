/**
 * Route guard: deny direct URL access when platformPermissions flag is false.
 * Redirects to Dashboard with Access Denied state. Does not change auth/roles.
 */

import { Navigate, useLocation } from "react-router-dom";
import RouteFallback from "../ui/components/RouteFallback";
import { useTranslation } from "../i18n/LanguageProvider";
import type { PlatformPermissionName } from "../utils/platformPermissions";
import { usePlatformPermissions } from "./PlatformPermissionsContext";

export const ACCESS_DENIED_MESSAGE = "Access Denied";

export type AccessDeniedLocationState = {
  accessDenied?: boolean;
  accessDeniedMessage?: string;
  from?: string;
};

type Props = {
  /** One permission, or any-of list (allowed if at least one is true). */
  permission: PlatformPermissionName | PlatformPermissionName[];
  children: React.ReactNode;
};

export default function RequirePlatformPermission({
  permission,
  children,
}: Props) {
  const { t } = useTranslation();
  const { can, loading } = usePlatformPermissions();
  const location = useLocation();

  if (loading) {
    return <RouteFallback label={t("app.checkingAccess")} />;
  }

  const required = Array.isArray(permission) ? permission : [permission];
  const allowed = required.some((p) => can(p));

  if (!allowed) {
    const state: AccessDeniedLocationState = {
      accessDenied: true,
      accessDeniedMessage: ACCESS_DENIED_MESSAGE,
      from: location.pathname,
    };
    return <Navigate to="/returns" replace state={state} />;
  }

  return <>{children}</>;
}
