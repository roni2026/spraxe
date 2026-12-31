'use client';

import { Pager } from '../pager';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase/client';
import { Header } from '@/components/layout/header';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { ArrowLeft, Users, Search, Loader2 } from 'lucide-react';

interface Customer {
  id: string;
  email: string;
  full_name: string | null;
  phone: string | null;
  role: string | null;
  created_at: string;
  total_orders?: number;
  total_spent?: number;
}

export default function CustomersPage() {
  const { toast } = useToast();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [page,setPage]=useState(0);
  const latest=useRef(0);
  const [search, setSearch] = useState('');

  useEffect(() => {
    const timer=setTimeout(loadCustomers,250);
    return ()=>{clearTimeout(timer);latest.current++};
  }, [page,search]);
  const [count,setCount]=useState<number|null>(null);

  const loadCustomers = async () => {
    setLoading(true);
    const request=++latest.current;
    try {
      const result=await supabase.rpc('staff_customers_page',{term:search.trim(),page_num:page});
      if(request!==latest.current)return;
      if(!result.error){
        setCustomers(result.data.rows);setCount(result.data.total);return;
      }
      if(result.error.code!=='PGRST202')throw result.error;
      setCount(null);
      const { data, error } = await supabase
        .from('profiles')
        .select('id, email, full_name, phone, role, created_at')
        .eq('role','customer')
        .order('created_at', { ascending: false });

      if (error) throw error;

      const counts = await supabase.rpc('staff_order_counts');
      if (counts.error) throw counts.error;
      const totals = new Map((counts.data || []).map((row: { customer_id: string; orders_count: number }) =>
        [row.customer_id, row.orders_count] as const));
      const customersWithStats = (data || []).map((customer: Customer) => ({
        ...customer, total_orders: totals.get(customer.id) ?? 0,
      }));

      if(request===latest.current)setCustomers(customersWithStats as Customer[]);
    } catch (err: any) {
      toast({ title: 'Error', description: err.message || 'Failed to load customers', variant: 'destructive' });
    } finally {
      if(request===latest.current)setLoading(false);
    }
  };

  const filtered = count!==null ? customers : customers.filter((c) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return (
      c.email?.toLowerCase().includes(q) ||
      c.full_name?.toLowerCase().includes(q) ||
      c.phone?.toLowerCase().includes(q)
    );
  });

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-b from-gray-50 via-white to-gray-50">
      <Header />

      <div className="container mx-auto px-4 py-8 flex-1">
        <div className="flex items-center gap-4 mb-6">
          <Link href="/admin">
            <Button variant="outline" size="sm">
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back
            </Button>
          </Link>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Users className="h-6 w-6 text-blue-900" />
            Customers
          </h1>
        </div>

        <Card className="mb-4">
          <CardContent className="pt-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <Input
                placeholder="Search by name, email, or phone..."
                value={search}
                onChange={(e) => {setPage(0);setSearch(e.target.value)}}
                className="pl-10"
              />
            </div>
          </CardContent>
        </Card>

        {count!==null && <Pager page={page} change={setPage} total={count}/>}
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-blue-900" />
          </div>
        ) : filtered.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center text-gray-500">
              No customers found.
            </CardContent>
          </Card>
        ) : (
          <Card>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 border-b">
                  <tr>
                    <th className="px-4 py-3 text-left font-semibold text-gray-700">Name</th>
                    <th className="px-4 py-3 text-left font-semibold text-gray-700">Email</th>
                    <th className="px-4 py-3 text-left font-semibold text-gray-700">Phone</th>
                    <th className="px-4 py-3 text-left font-semibold text-gray-700">Role</th>
                    <th className="px-4 py-3 text-left font-semibold text-gray-700">Orders</th>
                    <th className="px-4 py-3 text-left font-semibold text-gray-700">Joined</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filtered.map((c) => (
                    <tr key={c.id} className="hover:bg-gray-50">
                      <td className="px-4 py-3 font-medium text-gray-900">{c.full_name || '—'}</td>
                      <td className="px-4 py-3 text-gray-600">{c.email}</td>
                      <td className="px-4 py-3 text-gray-600">{c.phone || '—'}</td>
                      <td className="px-4 py-3">
                        <Badge variant={c.role === 'admin' ? 'default' : 'secondary'}>
                          {c.role || 'customer'}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-gray-600">{c.total_orders ?? 0}</td>
                      <td className="px-4 py-3 text-gray-500 text-xs">
                        {new Date(c.created_at).toLocaleDateString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}
