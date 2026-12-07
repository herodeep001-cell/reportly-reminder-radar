export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      activity_logs: {
        Row: {
          action: string
          actor_id: string | null
          affected_user_id: string | null
          created_at: string
          id: string
          new_data: Json | null
          old_data: Json | null
          record_id: string | null
          table_name: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          affected_user_id?: string | null
          created_at?: string
          id?: string
          new_data?: Json | null
          old_data?: Json | null
          record_id?: string | null
          table_name: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          affected_user_id?: string | null
          created_at?: string
          id?: string
          new_data?: Json | null
          old_data?: Json | null
          record_id?: string | null
          table_name?: string
        }
        Relationships: []
      }
      announcements: {
        Row: {
          author_id: string
          body: string
          created_at: string
          id: string
          target_ids: string[]
          target_type: string
          title: string
        }
        ComputedFields: never
        Insert: {
          author_id?: string
          body: string
          created_at?: string
          id?: string
          target_ids?: string[]
          target_type: string
          title: string
        }
        Update: {
          author_id?: string
          body?: string
          created_at?: string
          id?: string
          target_ids?: string[]
          target_type?: string
          title?: string
        }
        Relationships: []
      }
      attendance_records: {
        Row: {
          attendance_date: string
          attended: boolean
          id: string
          reason: string | null
          report_id: string | null
          submitted_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          attendance_date: string
          attended: boolean
          id?: string
          reason?: string | null
          report_id?: string | null
          submitted_at?: string
          user_id: string
        }
        Update: {
          attendance_date?: string
          attended?: boolean
          id?: string
          reason?: string | null
          report_id?: string | null
          submitted_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "attendance_records_report_id_fkey"
            columns: ["report_id"]
            isOneToOne: false
            referencedRelation: "daily_reports"
            referencedColumns: ["id"]
          },
        ]
      }
      daily_reports: {
        Row: {
          absence_reason: string | null
          attended_office: boolean
          authenticity_confirmed: boolean
          authenticity_confirmed_at: string | null
          downline_manual: Json | null
          flag_reason: string | null
          general_notes: string | null
          id: string
          is_late: boolean
          last_edit_reason: string | null
          prospects_contacted: number
          prospects_scouted: number
          replies_received: number
          report_date: string
          scouting_notes: string | null
          status: Database["public"]["Enums"]["report_state"]
          submitted_at: string
          updated_at: string
          user_id: string
          version: number
        }
        ComputedFields: never
        Insert: {
          absence_reason?: string | null
          attended_office: boolean
          authenticity_confirmed?: boolean
          authenticity_confirmed_at?: string | null
          downline_manual?: Json | null
          flag_reason?: string | null
          general_notes?: string | null
          id?: string
          is_late?: boolean
          last_edit_reason?: string | null
          prospects_contacted?: number
          prospects_scouted?: number
          replies_received?: number
          report_date: string
          scouting_notes?: string | null
          status?: Database["public"]["Enums"]["report_state"]
          submitted_at?: string
          updated_at?: string
          user_id: string
          version?: number
        }
        Update: {
          absence_reason?: string | null
          attended_office?: boolean
          authenticity_confirmed?: boolean
          authenticity_confirmed_at?: string | null
          downline_manual?: Json | null
          flag_reason?: string | null
          general_notes?: string | null
          id?: string
          is_late?: boolean
          last_edit_reason?: string | null
          prospects_contacted?: number
          prospects_scouted?: number
          replies_received?: number
          report_date?: string
          scouting_notes?: string | null
          status?: Database["public"]["Enums"]["report_state"]
          submitted_at?: string
          updated_at?: string
          user_id?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "daily_reports_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      delivery_evidence: {
        Row: {
          client_remark: string | null
          created_at: string
          delivery_date: string | null
          description: string | null
          evidence_kind: string
          file_name: string | null
          file_path: string
          id: string
          mime_type: string | null
          notes: string | null
          order_id: string
          uploaded_by: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          client_remark?: string | null
          created_at?: string
          delivery_date?: string | null
          description?: string | null
          evidence_kind?: string
          file_name?: string | null
          file_path: string
          id?: string
          mime_type?: string | null
          notes?: string | null
          order_id: string
          uploaded_by?: string
          user_id: string
        }
        Update: {
          client_remark?: string | null
          created_at?: string
          delivery_date?: string | null
          description?: string | null
          evidence_kind?: string
          file_name?: string | null
          file_path?: string
          id?: string
          mime_type?: string | null
          notes?: string | null
          order_id?: string
          uploaded_by?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "delivery_evidence_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      feedback: {
        Row: {
          author_id: string
          author_name: string | null
          created_at: string
          id: string
          improvements: string | null
          member_id: string
          period: Database["public"]["Enums"]["feedback_period"]
          period_end: string
          period_start: string
          positives: string | null
          rating: number
          remarks: string | null
        }
        ComputedFields: never
        Insert: {
          author_id?: string
          author_name?: string | null
          created_at?: string
          id?: string
          improvements?: string | null
          member_id: string
          period: Database["public"]["Enums"]["feedback_period"]
          period_end: string
          period_start: string
          positives?: string | null
          rating: number
          remarks?: string | null
        }
        Update: {
          author_id?: string
          author_name?: string | null
          created_at?: string
          id?: string
          improvements?: string | null
          member_id?: string
          period?: Database["public"]["Enums"]["feedback_period"]
          period_end?: string
          period_start?: string
          positives?: string | null
          rating?: number
          remarks?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "feedback_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      financial_accounts: {
        Row: {
          confirmed_by: string | null
          opening_balance: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          confirmed_by?: string | null
          opening_balance?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          confirmed_by?: string | null
          opening_balance?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "financial_accounts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      financial_allocations: {
        Row: {
          allocated_by: string | null
          amount: number
          created_at: string
          id: string
          note: string | null
          transaction_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          allocated_by?: string | null
          amount: number
          created_at?: string
          id?: string
          note?: string | null
          transaction_id: string
          user_id: string
        }
        Update: {
          allocated_by?: string | null
          amount?: number
          created_at?: string
          id?: string
          note?: string | null
          transaction_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "financial_allocations_transaction_id_fkey"
            columns: ["transaction_id"]
            isOneToOne: true
            referencedRelation: "financial_transactions"
            referencedColumns: ["id"]
          },
        ]
      }
      financial_ledger_entries: {
        Row: {
          actor_id: string | null
          amount: number
          created_at: string
          entry_kind: string
          id: string
          previous_balance: number
          previous_outstanding: number
          resulting_balance: number
          resulting_outstanding: number
          transaction_id: string
          type: Database["public"]["Enums"]["txn_type"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          amount: number
          created_at?: string
          entry_kind: string
          id?: string
          previous_balance: number
          previous_outstanding: number
          resulting_balance: number
          resulting_outstanding: number
          transaction_id: string
          type: Database["public"]["Enums"]["txn_type"]
          user_id: string
        }
        Update: {
          actor_id?: string | null
          amount?: number
          created_at?: string
          entry_kind?: string
          id?: string
          previous_balance?: number
          previous_outstanding?: number
          resulting_balance?: number
          resulting_outstanding?: number
          transaction_id?: string
          type?: Database["public"]["Enums"]["txn_type"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "financial_ledger_entries_transaction_id_fkey"
            columns: ["transaction_id"]
            isOneToOne: false
            referencedRelation: "financial_transactions"
            referencedColumns: ["id"]
          },
        ]
      }
      financial_transaction_adjustments: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          id: string
          original_transaction_id: string
          reason: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          id?: string
          original_transaction_id: string
          reason?: string | null
          user_id: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          id?: string
          original_transaction_id?: string
          reason?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "financial_transaction_adjustments_original_transaction_id_fkey"
            columns: ["original_transaction_id"]
            isOneToOne: false
            referencedRelation: "financial_transactions"
            referencedColumns: ["id"]
          },
        ]
      }
      financial_transactions: {
        Row: {
          amount: number
          chargeable_to_collections: boolean
          created_at: string
          created_by: string | null
          currency: string
          description: string
          evidence_path: string | null
          id: string
          payment_method: Database["public"]["Enums"]["payment_method"] | null
          reference: string | null
          remarks: string | null
          review_reason: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: Database["public"]["Enums"]["txn_status"]
          txn_date: string
          type: Database["public"]["Enums"]["txn_type"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          chargeable_to_collections?: boolean
          created_at?: string
          created_by?: string | null
          currency?: string
          description: string
          evidence_path?: string | null
          id?: string
          payment_method?: Database["public"]["Enums"]["payment_method"] | null
          reference?: string | null
          remarks?: string | null
          review_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["txn_status"]
          txn_date?: string
          type: Database["public"]["Enums"]["txn_type"]
          user_id: string
        }
        Update: {
          amount?: number
          chargeable_to_collections?: boolean
          created_at?: string
          created_by?: string | null
          currency?: string
          description?: string
          evidence_path?: string | null
          id?: string
          payment_method?: Database["public"]["Enums"]["payment_method"] | null
          reference?: string | null
          remarks?: string | null
          review_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["txn_status"]
          txn_date?: string
          type?: Database["public"]["Enums"]["txn_type"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "financial_transactions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      member_relationships: {
        Row: {
          created_at: string
          entered_name: string
          id: string
          matched_user_id: string | null
          member_id: string
          relation: Database["public"]["Enums"]["relation_type"]
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: Database["public"]["Enums"]["verification_status"]
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          entered_name: string
          id?: string
          matched_user_id?: string | null
          member_id: string
          relation: Database["public"]["Enums"]["relation_type"]
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["verification_status"]
        }
        Update: {
          created_at?: string
          entered_name?: string
          id?: string
          matched_user_id?: string | null
          member_id?: string
          relation?: Database["public"]["Enums"]["relation_type"]
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["verification_status"]
        }
        Relationships: [
          {
            foreignKeyName: "member_relationships_matched_user_id_fkey"
            columns: ["matched_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "member_relationships_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          body: string | null
          created_at: string
          event_key: string
          id: string
          link: string | null
          read_at: string | null
          title: string
          type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          created_at?: string
          event_key: string
          id?: string
          link?: string | null
          read_at?: string | null
          title: string
          type: string
          user_id: string
        }
        Update: {
          body?: string | null
          created_at?: string
          event_key?: string
          id?: string
          link?: string | null
          read_at?: string | null
          title?: string
          type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      order_status_history: {
        Row: {
          changed_by: string | null
          changed_by_name: string | null
          created_at: string
          id: string
          new_status: Database["public"]["Enums"]["order_status"]
          order_id: string
          previous_status: Database["public"]["Enums"]["order_status"] | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          changed_by?: string | null
          changed_by_name?: string | null
          created_at?: string
          id?: string
          new_status: Database["public"]["Enums"]["order_status"]
          order_id: string
          previous_status?: Database["public"]["Enums"]["order_status"] | null
          user_id: string
        }
        Update: {
          changed_by?: string | null
          changed_by_name?: string | null
          created_at?: string
          id?: string
          new_status?: Database["public"]["Enums"]["order_status"]
          order_id?: string
          previous_status?: Database["public"]["Enums"]["order_status"] | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_status_history_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          amount: number
          client_name: string
          completed_at: string | null
          created_at: string
          currency: string
          id: string
          notes: string | null
          order_date: string
          payment_method: Database["public"]["Enums"]["payment_method"]
          payment_status: Database["public"]["Enums"]["payment_status"]
          report_id: string | null
          service: string
          status: Database["public"]["Enums"]["order_status"]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          client_name: string
          completed_at?: string | null
          created_at?: string
          currency?: string
          id?: string
          notes?: string | null
          order_date?: string
          payment_method: Database["public"]["Enums"]["payment_method"]
          payment_status?: Database["public"]["Enums"]["payment_status"]
          report_id?: string | null
          service: string
          status?: Database["public"]["Enums"]["order_status"]
          updated_at?: string
          user_id: string
        }
        Update: {
          amount?: number
          client_name?: string
          completed_at?: string | null
          created_at?: string
          currency?: string
          id?: string
          notes?: string | null
          order_date?: string
          payment_method?: Database["public"]["Enums"]["payment_method"]
          payment_status?: Database["public"]["Enums"]["payment_status"]
          report_id?: string | null
          service?: string
          status?: Database["public"]["Enums"]["order_status"]
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "orders_report_id_fkey"
            columns: ["report_id"]
            isOneToOne: false
            referencedRelation: "daily_reports"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      organisation_settings: {
        Row: {
          deadline_time: string
          email_notifications: boolean
          exchange_rates: NonNullable<Json>
          id: number
          name: string
          reporting_currency: string
          timezone: string
          updated_at: string
          updated_by: string | null
          working_days: number[]
        }
        ComputedFields: never
        Insert: {
          deadline_time?: string
          email_notifications?: boolean
          exchange_rates?: NonNullable<Json>
          id?: number
          name?: string
          reporting_currency?: string
          timezone?: string
          updated_at?: string
          updated_by?: string | null
          working_days?: number[]
        }
        Update: {
          deadline_time?: string
          email_notifications?: boolean
          exchange_rates?: NonNullable<Json>
          id?: number
          name?: string
          reporting_currency?: string
          timezone?: string
          updated_at?: string
          updated_by?: string | null
          working_days?: number[]
        }
        Relationships: []
      }
      profiles: {
        Row: {
          account_status: string
          avatar_url: string | null
          created_at: string
          email: string
          id: string
          legal_name: string
          nickname: string
          personal_status: Database["public"]["Enums"]["personal_status"]
          phone: string | null
          status_message: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          account_status?: string
          avatar_url?: string | null
          created_at?: string
          email: string
          id: string
          legal_name: string
          nickname: string
          personal_status?: Database["public"]["Enums"]["personal_status"]
          phone?: string | null
          status_message?: string | null
          updated_at?: string
        }
        Update: {
          account_status?: string
          avatar_url?: string | null
          created_at?: string
          email?: string
          id?: string
          legal_name?: string
          nickname?: string
          personal_status?: Database["public"]["Enums"]["personal_status"]
          phone?: string | null
          status_message?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      relationship_verifications: {
        Row: {
          actor_id: string | null
          created_at: string
          id: string
          member_id: string
          new_match: string | null
          new_status: Database["public"]["Enums"]["verification_status"]
          note: string | null
          previous_match: string | null
          previous_status:
            | Database["public"]["Enums"]["verification_status"]
            | null
          relationship_id: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          created_at?: string
          id?: string
          member_id: string
          new_match?: string | null
          new_status: Database["public"]["Enums"]["verification_status"]
          note?: string | null
          previous_match?: string | null
          previous_status?:
            | Database["public"]["Enums"]["verification_status"]
            | null
          relationship_id: string
        }
        Update: {
          actor_id?: string | null
          created_at?: string
          id?: string
          member_id?: string
          new_match?: string | null
          new_status?: Database["public"]["Enums"]["verification_status"]
          note?: string | null
          previous_match?: string | null
          previous_status?:
            | Database["public"]["Enums"]["verification_status"]
            | null
          relationship_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "relationship_verifications_relationship_id_fkey"
            columns: ["relationship_id"]
            isOneToOne: false
            referencedRelation: "member_relationships"
            referencedColumns: ["id"]
          },
        ]
      }
      reminder_schedules: {
        Row: {
          created_at: string
          created_by: string | null
          days: number[]
          enabled: boolean
          id: string
          kind: string
          label: string
          remind_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          days?: number[]
          enabled?: boolean
          id?: string
          kind?: string
          label: string
          remind_at: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          days?: number[]
          enabled?: boolean
          id?: string
          kind?: string
          label?: string
          remind_at?: string
        }
        Relationships: []
      }
      report_change_logs: {
        Row: {
          created_at: string
          edited_by: string | null
          editor_name: string | null
          field: string
          id: string
          new_value: string | null
          old_value: string | null
          reason: string | null
          report_id: string
          user_id: string
          version: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          edited_by?: string | null
          editor_name?: string | null
          field: string
          id?: string
          new_value?: string | null
          old_value?: string | null
          reason?: string | null
          report_id: string
          user_id: string
          version: number
        }
        Update: {
          created_at?: string
          edited_by?: string | null
          editor_name?: string | null
          field?: string
          id?: string
          new_value?: string | null
          old_value?: string | null
          reason?: string | null
          report_id?: string
          user_id?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "report_change_logs_report_id_fkey"
            columns: ["report_id"]
            isOneToOne: false
            referencedRelation: "daily_reports"
            referencedColumns: ["id"]
          },
        ]
      }
      report_correction_requests: {
        Row: {
          created_at: string
          id: string
          message: string
          report_id: string
          requested_by: string
          requester_name: string | null
          resolved_at: string | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          message: string
          report_id: string
          requested_by?: string
          requester_name?: string | null
          resolved_at?: string | null
          status?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          message?: string
          report_id?: string
          requested_by?: string
          requester_name?: string | null
          resolved_at?: string | null
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "report_correction_requests_report_id_fkey"
            columns: ["report_id"]
            isOneToOne: false
            referencedRelation: "daily_reports"
            referencedColumns: ["id"]
          },
        ]
      }
      report_misses: {
        Row: {
          created_at: string
          id: string
          miss_date: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          miss_date: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          miss_date?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "report_misses_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      report_versions: {
        Row: {
          created_at: string
          edited_by: string | null
          id: string
          reason: string | null
          report_id: string
          snapshot: NonNullable<Json>
          user_id: string
          version: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          edited_by?: string | null
          id?: string
          reason?: string | null
          report_id: string
          snapshot: NonNullable<Json>
          user_id: string
          version: number
        }
        Update: {
          created_at?: string
          edited_by?: string | null
          id?: string
          reason?: string | null
          report_id?: string
          snapshot?: NonNullable<Json>
          user_id?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "report_versions_report_id_fkey"
            columns: ["report_id"]
            isOneToOne: false
            referencedRelation: "daily_reports"
            referencedColumns: ["id"]
          },
        ]
      }
      reporting_access_permissions: {
        Row: {
          active: boolean
          approved_at: string
          approved_by: string | null
          grantee_id: string
          id: string
          member_id: string
          note: string | null
          relationship_id: string | null
          revoked_at: string | null
          revoked_by: string | null
          scopes: string[]
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          approved_at?: string
          approved_by?: string | null
          grantee_id: string
          id?: string
          member_id: string
          note?: string | null
          relationship_id?: string | null
          revoked_at?: string | null
          revoked_by?: string | null
          scopes: string[]
        }
        Update: {
          active?: boolean
          approved_at?: string
          approved_by?: string | null
          grantee_id?: string
          id?: string
          member_id?: string
          note?: string | null
          relationship_id?: string | null
          revoked_at?: string | null
          revoked_by?: string | null
          scopes?: string[]
        }
        Relationships: [
          {
            foreignKeyName: "reporting_access_permissions_grantee_id_fkey"
            columns: ["grantee_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reporting_access_permissions_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      reporting_schedule_exceptions: {
        Row: {
          created_at: string
          created_by: string | null
          exception_date: string
          id: string
          reason: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          exception_date: string
          id?: string
          reason: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          exception_date?: string
          id?: string
          reason?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "reporting_schedule_exceptions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      role_permissions: {
        Row: {
          permission: string
          role: Database["public"]["Enums"]["app_role"]
        }
        ComputedFields: never
        Insert: {
          permission: string
          role: Database["public"]["Enums"]["app_role"]
        }
        Update: {
          permission?: string
          role?: Database["public"]["Enums"]["app_role"]
        }
        Relationships: []
      }
      scouting_evidence: {
        Row: {
          authenticity_confirmed: boolean
          confirmed_at: string
          created_at: string
          file_name: string | null
          file_path: string
          id: string
          report_id: string
          review_note: string | null
          review_status: string
          reviewed_at: string | null
          reviewed_by: string | null
          uploaded_by: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          authenticity_confirmed: boolean
          confirmed_at?: string
          created_at?: string
          file_name?: string | null
          file_path: string
          id?: string
          report_id: string
          review_note?: string | null
          review_status?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          uploaded_by?: string
          user_id: string
        }
        Update: {
          authenticity_confirmed?: boolean
          confirmed_at?: string
          created_at?: string
          file_name?: string | null
          file_path?: string
          id?: string
          report_id?: string
          review_note?: string | null
          review_status?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          uploaded_by?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "scouting_evidence_report_id_fkey"
            columns: ["report_id"]
            isOneToOne: false
            referencedRelation: "daily_reports"
            referencedColumns: ["id"]
          },
        ]
      }
      scouting_records: {
        Row: {
          contacted: number
          id: string
          notes: string | null
          record_date: string
          replies: number
          report_id: string
          scouted: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          contacted: number
          id?: string
          notes?: string | null
          record_date: string
          replies: number
          report_id: string
          scouted: number
          updated_at?: string
          user_id: string
        }
        Update: {
          contacted?: number
          id?: string
          notes?: string | null
          record_date?: string
          replies?: number
          report_id?: string
          scouted?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "scouting_records_report_id_fkey"
            columns: ["report_id"]
            isOneToOne: true
            referencedRelation: "daily_reports"
            referencedColumns: ["id"]
          },
        ]
      }
      team_leader_applications: {
        Row: {
          created_at: string
          experience: string | null
          id: string
          message: string | null
          reason: string
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: Database["public"]["Enums"]["request_status"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          experience?: string | null
          id?: string
          message?: string | null
          reason: string
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["request_status"]
          user_id: string
        }
        Update: {
          created_at?: string
          experience?: string | null
          id?: string
          message?: string | null
          reason?: string
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["request_status"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "team_leader_applications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      team_membership_requests: {
        Row: {
          id: string
          leader_id: string
          leader_name: string | null
          member_email: string | null
          member_id: string
          member_name: string | null
          note: string | null
          requested_at: string
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: Database["public"]["Enums"]["request_status"]
        }
        ComputedFields: never
        Insert: {
          id?: string
          leader_id: string
          leader_name?: string | null
          member_email?: string | null
          member_id: string
          member_name?: string | null
          note?: string | null
          requested_at?: string
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["request_status"]
        }
        Update: {
          id?: string
          leader_id?: string
          leader_name?: string | null
          member_email?: string | null
          member_id?: string
          member_name?: string | null
          note?: string | null
          requested_at?: string
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["request_status"]
        }
        Relationships: [
          {
            foreignKeyName: "team_membership_requests_leader_id_fkey"
            columns: ["leader_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_membership_requests_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      team_memberships: {
        Row: {
          active: boolean
          approved_by: string | null
          ended_at: string | null
          ended_by: string | null
          id: string
          leader_id: string
          member_id: string
          request_id: string | null
          started_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          approved_by?: string | null
          ended_at?: string | null
          ended_by?: string | null
          id?: string
          leader_id: string
          member_id: string
          request_id?: string | null
          started_at?: string
        }
        Update: {
          active?: boolean
          approved_by?: string | null
          ended_at?: string | null
          ended_by?: string | null
          id?: string
          leader_id?: string
          member_id?: string
          request_id?: string | null
          started_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "team_memberships_leader_id_fkey"
            columns: ["leader_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_memberships_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      can_manage: {
        Args: { _member: string; _viewer: string }
        Returns: boolean
      }
      can_view: {
        Args: { _member: string; _scope: string; _viewer: string }
        Returns: boolean
      }
      end_team_membership: { Args: { _id: string }; Returns: undefined }
      financial_balances: {
        Args: { _uid: string }
        Returns: {
          adjustments: number
          allocated: number
          available: number
          chargeable_expenses: number
          collected: number
          expenses: number
          opening: number
          outstanding: number
          pending_count: number
          received: number
          remitted: number
        }[]
      }
      find_member_by_email: {
        Args: { _email: string }
        Returns: {
          avatar_url: string
          email: string
          has_team: boolean
          id: string
          legal_name: string
          nickname: string
        }[]
      }
      get_relationship_cards: {
        Args: { _member: string }
        Returns: {
          avatar_url: string
          entered_name: string
          legal_name: string
          matched_user_id: string
          nickname: string
          relation: Database["public"]["Enums"]["relation_type"]
          status: Database["public"]["Enums"]["verification_status"]
        }[]
      }
      get_top_earners: {
        Args: { _since?: string }
        Returns: {
          avatar_url: string
          completed_count: number
          nickname: string
          order_count: number
          total_value: number
          user_id: string
        }[]
      }
      grant_reporting_access: {
        Args: {
          _grantee: string
          _member: string
          _note?: string
          _relationship?: string
          _scopes: string[]
        }
        Returns: string
      }
      has_access: {
        Args: { _member: string; _scope: string; _viewer: string }
        Returns: boolean
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_announcement_target: {
        Args: { _ids: string[]; _type: string; _uid: string }
        Returns: boolean
      }
      is_super_admin: { Args: { _uid: string }; Returns: boolean }
      leads: { Args: { _leader: string; _member: string }; Returns: boolean }
      mark_all_notifications_read: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      member_balances: {
        Args: Record<PropertyKey, never>
        Returns: {
          allocated: number
          available: number
          avatar_url: string
          collected: number
          expenses: number
          leader_id: string
          legal_name: string
          nickname: string
          opening: number
          outstanding: number
          pending_count: number
          received: number
          remitted: number
          user_id: string
        }[]
      }
      notify_super_admins: {
        Args: {
          _body: string
          _except?: string
          _key: string
          _link: string
          _title: string
          _type: string
        }
        Returns: undefined
      }
      notify_supervisors: {
        Args: {
          _body: string
          _key: string
          _link: string
          _member: string
          _title: string
          _type: string
        }
        Returns: undefined
      }
      notify_user: {
        Args: {
          _body: string
          _key: string
          _link: string
          _title: string
          _type: string
          _uid: string
        }
        Returns: undefined
      }
      org_today: { Args: Record<PropertyKey, never>; Returns: string }
      process_reminders: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      report_deadline: { Args: { _d: string }; Returns: string }
      review_membership_request: {
        Args: { _approve: boolean; _id: string; _note?: string }
        Returns: undefined
      }
      review_team_leader_application: {
        Args: { _approve: boolean; _id: string; _note?: string }
        Returns: undefined
      }
      revoke_reporting_access: { Args: { _id: string }; Returns: undefined }
      search_people: {
        Args: { _q: string }
        Returns: {
          avatar_url: string
          id: string
          legal_name: string
          nickname: string
        }[]
      }
      set_account_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: undefined
      }
    }
    Enums: {
      app_role: "super_admin" | "admin" | "member"
      feedback_period: "daily" | "weekly" | "monthly"
      order_status: "new" | "in_progress" | "completed"
      payment_method: "bank_transfer" | "card" | "cash" | "other"
      payment_status: "unpaid" | "partially_paid" | "paid" | "refunded"
      personal_status: "available" | "working" | "away" | "on_leave"
      relation_type: "sponsor" | "team_leader"
      report_state: "submitted" | "late" | "flagged" | "archived"
      request_status: "pending" | "approved" | "rejected"
      txn_status: "pending" | "approved" | "rejected" | "reversed"
      txn_type:
        | "allocation"
        | "received"
        | "collection"
        | "expense"
        | "remittance"
        | "adjustment"
      verification_status:
        | "pending"
        | "verified"
        | "rejected"
        | "needs_correction"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["super_admin", "admin", "member"],
      feedback_period: ["daily", "weekly", "monthly"],
      order_status: ["new", "in_progress", "completed"],
      payment_method: ["bank_transfer", "card", "cash", "other"],
      payment_status: ["unpaid", "partially_paid", "paid", "refunded"],
      personal_status: ["available", "working", "away", "on_leave"],
      relation_type: ["sponsor", "team_leader"],
      report_state: ["submitted", "late", "flagged", "archived"],
      request_status: ["pending", "approved", "rejected"],
      txn_status: ["pending", "approved", "rejected", "reversed"],
      txn_type: [
        "allocation",
        "received",
        "collection",
        "expense",
        "remittance",
        "adjustment",
      ],
      verification_status: [
        "pending",
        "verified",
        "rejected",
        "needs_correction",
      ],
    },
  },
} as const
