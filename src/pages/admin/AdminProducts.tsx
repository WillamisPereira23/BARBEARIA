import { useState } from 'react';
import { toast } from 'sonner';
import { Minus, Package, Pencil, Plus, ShoppingCart, Trash2 } from 'lucide-react';
import { PageHeader } from '@/components/layout/DashboardLayout';
import { Button } from '@/components/ui/Button';
import { Badge, EmptyState, SkeletonList } from '@/components/ui/Feedback';
import { Input, Select, Textarea, Toggle } from '@/components/ui/Field';
import { ImageUpload } from '@/components/ui/ImageUpload';
import { Modal } from '@/components/ui/Modal';
import { useProducts } from '@/hooks/useShopData';
import { friendlyError, supabase } from '@/lib/supabase';
import { money } from '@/lib/format';
import { cn } from '@/lib/cn';
import type { Product } from '@/types/database';

const CATEGORIES = ['pomada', 'oleo', 'shampoo', 'bebida', 'acessorio', 'outros'];
const empty: Partial<Product> = { name: '', description: '', category: 'pomada', price: 0, cost: 0, stock: 0, min_stock: 3, is_active: true, image_url: null };

export default function AdminProducts() {
  const { data, loading, refetch } = useProducts(true);
  const [editing, setEditing] = useState<Partial<Product> | null>(null);
  const [saving, setSaving] = useState(false);
  const [cart, setCart] = useState<Record<string, number>>({});
  const [payment, setPayment] = useState('pix');
  const [selling, setSelling] = useState(false);

  const cartItems = Object.entries(cart).map(([id, qty]) => ({ product: data?.find((p) => p.id === id)!, qty })).filter((x) => x.product);
  const cartTotal = cartItems.reduce((n, x) => n + Number(x.product.price) * x.qty, 0);
  const add = (p: Product, delta: number) =>
    setCart((c) => {
      const next = Math.min(Math.max((c[p.id] ?? 0) + delta, 0), p.stock);
      const { [p.id]: _, ...rest } = c;
      return next ? { ...rest, [p.id]: next } : rest;
    });

  async function save() {
    if (!editing?.name) return toast.error('Informe o nome.');
    setSaving(true);
    const { id, ...rest } = editing;
    const payload = { ...rest, price: Number(rest.price), cost: Number(rest.cost), stock: Number(rest.stock), min_stock: Number(rest.min_stock) };
    const { error } = id ? await supabase.from('products').update(payload).eq('id', id) : await supabase.from('products').insert(payload);
    setSaving(false);
    if (error) return toast.error(friendlyError(error));
    toast.success('Produto salvo');
    setEditing(null);
    refetch();
  }

  async function sell() {
    setSelling(true);
    const { data: total, error } = await supabase.rpc('sell_products', {
      p_items: cartItems.map((x) => ({ product_id: x.product.id, quantity: x.qty })),
      p_payment_method: payment,
    });
    setSelling(false);
    if (error) return toast.error(friendlyError(error));
    toast.success(`Venda registrada: ${money(total as number)}`);
    setCart({});
    refetch();
  }

  return (
    <>
      <PageHeader title="Produtos & PDV" description="Estoque com baixa automática nas vendas do balcão e da cadeira." actions={<Button onClick={() => setEditing({ ...empty })}><Plus className="h-4 w-4" /> Novo produto</Button>} />

      <div className="grid gap-5 xl:grid-cols-[1fr_340px]">
        <div>
          {loading && !data ? (
            <SkeletonList rows={4} className="h-16" />
          ) : !data?.length ? (
            <EmptyState icon={Package} title="Nenhum produto" action={<Button onClick={() => setEditing({ ...empty })}>Cadastrar</Button>} />
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {data.map((p) => {
                const low = p.stock <= p.min_stock;
                return (
                  <div key={p.id} className={cn('card flex gap-3 p-4', !p.is_active && 'opacity-50')}>
                    {p.image_url ? <img src={p.image_url} alt="" className="h-16 w-16 rounded-xl object-cover" /> : <div className="grid h-16 w-16 place-items-center rounded-xl bg-ink-600"><Package className="h-6 w-6 text-zinc-500" /></div>}
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{p.name}</p>
                      <p className="text-sm font-semibold tabular-nums text-gold">{money(p.price)}</p>
                      <p className="mt-1 flex items-center gap-2 text-xs">
                        <Badge tone={p.stock === 0 ? 'red' : low ? 'orange' : 'gray'}>{p.stock} un.</Badge>
                        <span className="capitalize text-zinc-500">{p.category}</span>
                      </p>
                    </div>
                    <div className="flex flex-col items-end justify-between">
                      <Button variant="ghost" size="icon" onClick={() => setEditing(p)} aria-label="Editar"><Pencil className="h-4 w-4" /></Button>
                      <Button variant="secondary" size="sm" disabled={!p.is_active || p.stock <= (cart[p.id] ?? 0)} onClick={() => add(p, 1)}>
                        <Plus className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <aside className="card h-fit p-5 xl:sticky xl:top-6">
          <h3 className="flex items-center gap-2 font-semibold"><ShoppingCart className="h-4 w-4 text-gold" /> Venda rápida</h3>
          {cartItems.length === 0 ? (
            <p className="py-8 text-center text-sm text-zinc-500">Adicione produtos com o botão +</p>
          ) : (
            <ul className="mt-4 space-y-2">
              {cartItems.map(({ product, qty }) => (
                <li key={product.id} className="flex items-center gap-2 text-sm">
                  <span className="flex-1 truncate">{product.name}</span>
                  <button onClick={() => add(product, -1)} className="rounded p-1 hover:bg-white/5" aria-label="Menos"><Minus className="h-3.5 w-3.5" /></button>
                  <span className="w-5 text-center tabular-nums">{qty}</span>
                  <button onClick={() => add(product, 1)} className="rounded p-1 hover:bg-white/5" aria-label="Mais"><Plus className="h-3.5 w-3.5" /></button>
                  <span className="w-20 text-right tabular-nums">{money(Number(product.price) * qty)}</span>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-4 space-y-3 border-t border-white/5 pt-4">
            <Select value={payment} onChange={(e) => setPayment(e.target.value)}>
              <option value="pix">Pix</option><option value="cartao">Cartão</option><option value="dinheiro">Dinheiro</option>
            </Select>
            <div className="flex justify-between font-semibold"><span>Total</span><span className="tabular-nums text-gold">{money(cartTotal)}</span></div>
            <div className="flex gap-2">
              <Button variant="ghost" size="icon" onClick={() => setCart({})} disabled={!cartItems.length} aria-label="Limpar"><Trash2 className="h-4 w-4" /></Button>
              <Button className="flex-1" disabled={!cartItems.length} loading={selling} onClick={sell}>Registrar venda</Button>
            </div>
          </div>
        </aside>
      </div>

      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.id ? 'Editar produto' : 'Novo produto'} footer={<Button loading={saving} onClick={save}>Salvar</Button>}>
        {editing && (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <Input label="Nome" value={editing.name ?? ''} onChange={(e) => setEditing({ ...editing, name: e.target.value })} />
              <Select label="Categoria" value={editing.category} onChange={(e) => setEditing({ ...editing, category: e.target.value })}>
                {CATEGORIES.map((c) => <option key={c} value={c} className="capitalize">{c}</option>)}
              </Select>
            </div>
            <Textarea label="Descrição" value={editing.description ?? ''} onChange={(e) => setEditing({ ...editing, description: e.target.value })} />
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Input label="Preço" type="number" step={0.1} value={editing.price ?? 0} onChange={(e) => setEditing({ ...editing, price: Number(e.target.value) })} />
              <Input label="Custo" type="number" step={0.1} value={editing.cost ?? 0} onChange={(e) => setEditing({ ...editing, cost: Number(e.target.value) })} />
              <Input label="Estoque" type="number" min={0} value={editing.stock ?? 0} onChange={(e) => setEditing({ ...editing, stock: Number(e.target.value) })} />
              <Input label="Mínimo" type="number" min={0} value={editing.min_stock ?? 0} onChange={(e) => setEditing({ ...editing, min_stock: Number(e.target.value) })} />
            </div>
            <ImageUpload bucket="catalog" value={editing.image_url} onChange={(url) => setEditing({ ...editing, image_url: url })} />
            <Toggle checked={!!editing.is_active} onChange={(v) => setEditing({ ...editing, is_active: v })} label="Ativo" />
          </div>
        )}
      </Modal>
    </>
  );
}
