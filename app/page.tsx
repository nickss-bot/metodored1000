import Link from "next/link";

export default function Home() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100vh', fontFamily: 'sans-serif', backgroundColor: '#f9fafb' }}>
      <h1 style={{ fontSize: '2.5rem', marginBottom: '1rem', color: '#111827' }}>Bem-vindo ao Red1000</h1>
      <p style={{ fontSize: '1.2rem', marginBottom: '2rem', color: '#4b5563' }}>Selecione o seu portal de acesso:</p>
      
      <div style={{ display: 'flex', gap: '15px' }}>
        <Link href="/aluno" style={{ padding: '12px 24px', backgroundColor: '#ef4444', color: 'white', textDecoration: 'none', borderRadius: '8px', fontWeight: 'bold' }}>
          Portal do Aluno
        </Link>
        <Link href="/professor" style={{ padding: '12px 24px', backgroundColor: '#1f2937', color: 'white', textDecoration: 'none', borderRadius: '8px', fontWeight: 'bold' }}>
          Portal do Professor
        </Link>
      </div>
    </div>
  );
}
