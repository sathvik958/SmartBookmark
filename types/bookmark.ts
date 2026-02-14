export interface Bookmark {
  id: string;
  user_id: string;
  url: string;
  title: string;
  description?: string;
  is_favorite?: boolean;
  tags?: string[];
  created_at: string;
}
