/**
 * Status público via SDK oficial `@centralmacatuba/status` (pin exato).
 * A leitura/agregação (Upptime + WebSocket Monitor) vive na SDK; aqui ficam
 * só os helpers P2P específicos da CLI, que não foram para a SDK de propósito.
 */
export {
  fetchMonitorDocument,
  fetchMonitorServices,
  fetchUpptimeServices,
  filterServices,
  isMcraftUpptimeSite,
  isMonitorStatusDocument,
  overallServiceState,
  parseUpptimeHistory,
  parseUpptimeSites,
  type MonitorFetchOptions,
  type MonitorService,
  type MonitorStatusDocument,
  type PublicServiceStatus,
  type ServiceState,
  type StatusFetchOptions,
  type StatusGroup,
  type UpptimeSite,
} from "@centralmacatuba/status";

import type { PublicServiceStatus } from "@centralmacatuba/status";

export function unknownP2PRelayServices(reason: string): PublicServiceStatus[] {
  return ["mcraft-p2p", "mcraft-p2p-peerjs", "eaglercraft-relay", "eaglercraft-wisp"].map((id) => ({
    id, name: id, state: "unknown", url: "https://websocket.centralmacatuba.qzz.io",
    source: "WebSocket Monitor", checkedAt: null, stateSince: null, stale: true, responseTimeMs: null, reason,
  }));
}

export function completeP2PRelayServices(services: PublicServiceStatus[], reason: string): PublicServiceStatus[] {
  const expected = ["mcraft-p2p", "mcraft-p2p-peerjs", "eaglercraft-relay", "eaglercraft-wisp"];
  const selected = selectP2PRelayServices(services);
  const byId = new Map(selected.map((service) => [service.id, service]));
  const missing = unknownP2PRelayServices(reason);
  return expected.map((id) => byId.get(id) ?? missing.find((service) => service.id === id)!);
}

export function selectP2PRelayServices(services: PublicServiceStatus[]): PublicServiceStatus[] {
  return services.filter((service) => /p2p|eaglercraft.*(?:relay|wisp)|(?:relay|wisp).*eaglercraft/i.test(
    `${service.id} ${service.name} ${service.url}`,
  ));
}
