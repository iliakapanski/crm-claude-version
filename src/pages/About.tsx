import { Layout } from "@/components/Layout";

export default function About() {
  return (
    <Layout>
      <div className="container max-w-2xl py-16 md:py-24">
        <h1 className="text-3xl md:text-4xl font-bold text-foreground mb-4">О компании</h1>
        <div className="h-0.5 w-12 bg-primary rounded-full mb-8" />
        <p className="text-muted-foreground text-base leading-relaxed">
          Здесь скоро появится информация о компании QazJihaz.
        </p>
      </div>
    </Layout>
  );
}
