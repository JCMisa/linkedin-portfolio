"use client";

import {
  RouteError,
  type RouteErrorProps,
} from "@/components/shared/RouteError";

export default function AdminError(props: RouteErrorProps) {
  return <RouteError {...props} as="div" />;
}
