'use client';

import { createContext, useContext, useEffect, useState } from 'react';
import type { AuthChangeEvent, Session, User } from '@supabase/supabase-js';
import { panelAccess } from '@/lib/auth/panel-access';
import { Profile } from '@/lib/supabase/types';

interface AuthContextType {
  accessUnavailable: boolean;
  permissions: string[] | null;
  user: User | null;
  profile: Profile | null;
  loading: boolean;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  accessUnavailable: false,
  permissions: null,
  user: null,
  profile: null,
  loading: true,
  signOut: async () => {},
  refreshProfile: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  const [access, setAccess] = useState<{ id: string; keys: string[]; unavailable: boolean } | null>(null);
  const permissions = access && access.id === user?.id ? access.keys : null;

  useEffect(() => {
    setAccess(null);
    if (!user) return;
    const id = user.id;
    let active = true;
    let version = 0;
    async function refresh() {
      const request = ++version;
      const { supabase } = await import('@/lib/supabase/client');
      const access = await panelAccess(supabase, id);
      if (active && request === version) {
        setAccess({ id, ...access });
      }
    }
    refresh();
    window.addEventListener('focus', refresh);
    const timer = window.setInterval(refresh, 60000);
    return () => {
      active = false;
      window.removeEventListener('focus', refresh);
      window.clearInterval(timer);
    };
  }, [user?.id]);

  const fetchProfile = async (userId: string) => {
    const { supabase } = await import('@/lib/supabase/client');
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle();

    if (data) {
      setProfile(data);
    } else if (!error) {
      const { data: userData } = await supabase.auth.getUser();
      if (userData.user) {
        const fullName = userData.user.user_metadata?.full_name ||
                        userData.user.user_metadata?.name ||
                        userData.user.email?.split('@')[0] ||
                        'User';

        const { data: newProfile } = await supabase
          .from('profiles')
          .insert({
            id: userId,
            full_name: fullName,
            role: 'customer',
          })
          .select()
          .single();

        if (newProfile) {
          setProfile(newProfile);
        }
      }
    }
  };

  const refreshProfile = async () => {
    if (user) {
      await fetchProfile(user.id);
    }
  };

  useEffect(() => {
    let active = true;
    let unsubscribe: (() => void) | undefined;
    // INITIAL_SESSION also covers returning customers. Subscribe immediately
    // after hydration without loading the SDK in the first render bundle.
    void import('@/lib/supabase/client').then(({ supabase }) => {
      if (!active) return;
      const { data: { subscription } } = supabase.auth.onAuthStateChange(
        (_event: AuthChangeEvent, session: Session | null) => {
          if (!active) return;
          setUser(session?.user ?? null);
          if (session?.user) void fetchProfile(session.user.id);
          else setProfile(null);
          setLoading(false);
        }
      );
      unsubscribe = () => subscription.unsubscribe();
    }).catch(() => {
      if (active) setLoading(false);
    });
    return () => {
      active = false;
      unsubscribe?.();
    };
  }, []);

  const signOut = async () => {
    const { supabase } = await import('@/lib/supabase/client');
    await supabase.auth.signOut();
    setUser(null);
    setProfile(null);
  };

  return (
    <AuthContext.Provider value={{ user, accessUnavailable: !!access?.unavailable, permissions, profile, loading, signOut, refreshProfile }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
