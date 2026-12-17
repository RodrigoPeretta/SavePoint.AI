export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "account_categories": {
                  Row: {
                    "created_at": string,"id": string,"name": string,"name_key": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"name": string,"name_key": string,"user_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"name"?: string,"name_key"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"account_preferences": {
                  Row: {
                    "created_at": string,"my_platforms": (string)[] | null,"sound_enabled": boolean,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"my_platforms"?: (string)[] | null,"sound_enabled"?: boolean,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"my_platforms"?: (string)[] | null,"sound_enabled"?: boolean,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"game_completions": {
                  Row: {
                    "comment": string | null,"completed_month": string,"created_at": string,"game_id": string,"id": string,"rating": number | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "comment"?: string | null,"completed_month": string,"created_at"?: string,"game_id": string,"id"?: string,"rating"?: number | null,"user_id"?: string
                  }
                  Update: {
                    "comment"?: string | null,"completed_month"?: string,"created_at"?: string,"game_id"?: string,"id"?: string,"rating"?: number | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "game_completions_game_fk"
      columns: ["game_id","user_id"]
isOneToOne: false
      referencedRelation: "games"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"games": {
                  Row: {
                    "abandoned_month": string | null,"account_category_id": string | null,"backlog_added_at": string | null,"backlog_status": string | null,"category_genre": string | null,"cover_url": string | null,"created_at": string,"critic_score": number | null,"critic_score_origin": string | null,"failed_sources": (string)[],"hltb_id": number | null,"id": string,"igdb_id": number | null,"locked_fields": (string)[],"metacritic_slug": string | null,"ownership": string,"platform": string,"playtime_main": number | null,"playtime_main_extra": number | null,"playtime_origin": string | null,"pre_completion_status": string | null,"purchase_planned": boolean | null,"purchased_on": string | null,"refreshed_at": string | null,"release_counts_as_delay": boolean,"release_date": string | null,"release_origin": string | null,"release_precision": string,"started_on": string | null,"subscription_ends_on": string | null,"subscription_service": string | null,"subscription_service_name": string | null,"title": string,"updated_at": string,"user_id": string,"watch_year": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "abandoned_month"?: string | null,"account_category_id"?: string | null,"backlog_added_at"?: string | null,"backlog_status"?: string | null,"category_genre"?: string | null,"cover_url"?: string | null,"created_at"?: string,"critic_score"?: number | null,"critic_score_origin"?: string | null,"failed_sources"?: (string)[],"hltb_id"?: number | null,"id"?: string,"igdb_id"?: number | null,"locked_fields"?: (string)[],"metacritic_slug"?: string | null,"ownership": string,"platform": string,"playtime_main"?: number | null,"playtime_main_extra"?: number | null,"playtime_origin"?: string | null,"pre_completion_status"?: string | null,"purchase_planned"?: boolean | null,"purchased_on"?: string | null,"refreshed_at"?: string | null,"release_counts_as_delay"?: boolean,"release_date"?: string | null,"release_origin"?: string | null,"release_precision": string,"started_on"?: string | null,"subscription_ends_on"?: string | null,"subscription_service"?: string | null,"subscription_service_name"?: string | null,"title": string,"updated_at"?: string,"user_id"?: string,"watch_year"?: number | null
                  }
                  Update: {
                    "abandoned_month"?: string | null,"account_category_id"?: string | null,"backlog_added_at"?: string | null,"backlog_status"?: string | null,"category_genre"?: string | null,"cover_url"?: string | null,"created_at"?: string,"critic_score"?: number | null,"critic_score_origin"?: string | null,"failed_sources"?: (string)[],"hltb_id"?: number | null,"id"?: string,"igdb_id"?: number | null,"locked_fields"?: (string)[],"metacritic_slug"?: string | null,"ownership"?: string,"platform"?: string,"playtime_main"?: number | null,"playtime_main_extra"?: number | null,"playtime_origin"?: string | null,"pre_completion_status"?: string | null,"purchase_planned"?: boolean | null,"purchased_on"?: string | null,"refreshed_at"?: string | null,"release_counts_as_delay"?: boolean,"release_date"?: string | null,"release_origin"?: string | null,"release_precision"?: string,"started_on"?: string | null,"subscription_ends_on"?: string | null,"subscription_service"?: string | null,"subscription_service_name"?: string | null,"title"?: string,"updated_at"?: string,"user_id"?: string,"watch_year"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "games_account_category_fk"
      columns: ["account_category_id","user_id"]
isOneToOne: false
      referencedRelation: "account_categories"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"release_history": {
                  Row: {
                    "counts_as_delay": boolean,"game_id": string,"id": string,"recorded_at": string,"release_date": string | null,"release_precision": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "counts_as_delay"?: boolean,"game_id": string,"id"?: string,"recorded_at"?: string,"release_date"?: string | null,"release_precision": string,"user_id"?: string
                  }
                  Update: {
                    "counts_as_delay"?: boolean,"game_id"?: string,"id"?: string,"recorded_at"?: string,"release_date"?: string | null,"release_precision"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "release_history_game_fk"
      columns: ["game_id","user_id"]
isOneToOne: false
      referencedRelation: "games"
      referencedColumns: ["id","user_id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "complete_game":
{ Args: { "p_comment": string,"p_game_id": string,"p_month": string,"p_rating": number }; Returns: string
                           },
"health":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"undo_completion":
{ Args: { "p_game_id": string }; Returns: undefined
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "public": {
          Enums: {
            
          }
        }
} as const
