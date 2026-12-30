-- Execute este script no SQL Editor do seu projeto no Supabase
-- (Dashboard > SQL Editor > New query > Run)

create table if not exists public.categories (
  id text primary key,
  name text not null,
  color text not null default '#007AFF',
  icon text not null default 'tag',
  keywords text[] not null default '{}',
  created_at timestamptz not null default now()
);

create table if not exists public.expenses (
  id text primary key,
  description text not null,
  amount numeric(12, 2) not null,
  category_id text references public.categories(id) on delete set null,
  date date not null,
  source text not null default 'manual' check (source in ('manual', 'ocr')),
  receipt_id text,
  created_at timestamptz not null default now()
);

-- Políticas abertas para desenvolvimento inicial (antes de adicionar login/autenticação)
alter table public.categories enable row level security;
alter table public.expenses enable row level security;

drop policy if exists "Allow all categories" on public.categories;
create policy "Allow all categories" on public.categories
  for all using (true) with check (true);

drop policy if exists "Allow all expenses" on public.expenses;
create policy "Allow all expenses" on public.expenses
  for all using (true) with check (true);

-- Categorias iniciais (opcional - o app também cria automaticamente se a tabela estiver vazia)
insert into public.categories (id, name, color, icon, keywords) values
  ('alimentacao-basica', 'Alimentação Básica', '#34C759', 'utensils', array['arroz','feijao','feijão','farinha','carne','frango','peixe','ovo','ovos','leite','pao','pão','macarrao','macarrão','oleo','óleo','azeite','sal','acucar','açúcar','cafe','café','manteiga','queijo','presunto','tomate','batata','cebola','alface','banana','maca','maçã','fruta','verdura']),
  ('bebida-alcoolica', 'Bebida Alcoólica', '#AF52DE', 'wine', array['cerveja','vinho','chopp','whisky','vodka','cachaca','cachaça','gin','espumante','heineken','skol','brahma','antarctica','stella','corona']),
  ('doces', 'Doces e Bebidas', '#FF9500', 'candy', array['refrigerante','coca','coca-cola','guarana','guaraná','fanta','sprite','pepsi','chocolate','bala','biscoito','bolacha','sorvete','doce','bolo','pudim','suco','energetico','energético','salgadinho']),
  ('cuidado-pessoal', 'Cuidado Pessoal', '#5AC8FA', 'sparkles', array['sabonete','shampoo','condicionador','pasta de dente','creme dental','escova','desodorante','perfume','hidratante','papel higienico','papel higiênico','absorvente','protetor solar','barbear','farmacia','farmácia','remedio','remédio']),
  ('produto-limpeza', 'Produto de Limpeza', '#007AFF', 'spray', array['detergente','sabao','sabão','amaciante','agua sanitaria','água sanitária','desinfetante','alcool','álcool','esponja','bombril','veja','multiuso','cloro','saco de lixo','limpeza']),
  ('vestuario', 'Vestuário', '#FF2D55', 'shirt', array['calca','calça','camisa','camiseta','short','shorts','bermuda','vestido','saia','tenis','tênis','sapato','sandalia','sandália','meia','cueca','calcinha','jaqueta','casaco','roupa']),
  ('transporte', 'Transporte', '#5856D6', 'car', array['gasolina','etanol','diesel','combustivel','combustível','uber','99','taxi','táxi','onibus','ônibus','metro','metrô','estacionamento','pedagio','pedágio','posto']),
  ('manutencao-veiculo', 'Manutenção Veículo', '#FF3B30', 'wrench', array['troca oleo','troca de oleo','troca óleo','troca de óleo','oleo motor','filtro','pneu','alinhamento','balanceamento','mecanico','mecânico','oficina','freio','bateria','revisao','revisão','lavagem','lava rapido','lava rápido','peca','peça']),
  ('servicos', 'Serviços', '#30B0C7', 'scissors', array['corte cabelo','corte de cabelo','barbeiro','barbearia','salao','salão','manicure','academia','internet','celular','luz','energia','agua','água','assinatura','netflix','spotify','conserto','servico','serviço'])
on conflict (id) do nothing;
