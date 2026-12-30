'use client';

import { createContext, useContext, useEffect, useState } from 'react';
import type { AuthChangeEvent, Session, User } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase/client';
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
      const { data, error } = await supabase.rpc('my_admin_features');
      if (active && request === version) {
        setAccess({ id, unavailable: !!error, keys: !error && Array.isArray(data) ? data : [] });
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
    supabase.auth.getSession().then(({ data }: { data: { session: Session | null } }) => {
      const session = data.session;
      setUser(session?.user ?? null);
      if (session?.user) {
        fetchProfile(session.user.id);
      }
      setLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event: AuthChangeEvent, session: Session | null) => {
      (async () => {
        setUser(session?.user ?? null);
        if (session?.user) {
          await fetchProfile(session.user.id);
        } else {
          setProfile(null);
        }
        setLoading(false);
      })();
    });

    return () => subscription.unsubscribe();
  }, []);

  const signOut = async () => {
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
