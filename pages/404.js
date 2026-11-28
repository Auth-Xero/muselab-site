import React from "react";
import Layout from "../components/layout";
import Button from "../components/button";

export default function NotFound() {
  return (
    <Layout title="Page not found" center className="text-center">
      <h1 className="text-6xl md:text-7xl lg:text-8xl xl:text-9xl text-white font-black">404</h1>
      <p className="text-2xl text-white font-bold mb-10">Page not found</p>
      <Button href="/">Back to home</Button>
    </Layout>
  );
}
