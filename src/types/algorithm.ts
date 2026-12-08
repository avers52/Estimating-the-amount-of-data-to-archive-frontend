export interface Algorithm {
  algorithm_id: number;
  algorithm_name: string;
  algorithm_description: string | null;
  compression_ratio: number;
  compression_speed_mbps: number;
  image_url: string | null;
  video_url: string | null;
  likes_count: number;
  is_creator?: number;
  is_liked?: number;
  feed_position?: number;
  feed_batch_position?: number;
  feed_batch_size?: number;
  created_at?: string;
  configured_at?: string | null;
}
export interface CatalogResponse {
  items: Algorithm[];
  total: number;
  page: number;
  limit: number;
  query_ms: number | null;
}
