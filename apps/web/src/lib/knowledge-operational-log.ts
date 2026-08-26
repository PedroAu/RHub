export type KnowledgeOperationalEvent =
  | "knowledge_facts_search_failed"
  | "knowledge_fact_validation_failed"
  | "knowledge_search_failed"
  | "knowledge_embedding_fallback"
  | "knowledge_original_signing_failed"
  | "knowledge_analysis_read_failed"
  | "knowledge_analysis_publish_failed"
  | "knowledge_decision_record_failed"
  | "knowledge_scenario_read_failed"
  | "knowledge_scenario_write_failed";

export function logKnowledgeOperationalError(event: KnowledgeOperationalEvent) {
  console.error(event);
}

export function logKnowledgeOperationalWarning(
  event: KnowledgeOperationalEvent,
) {
  console.warn(event);
}
