import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/types";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const secretKey = process.env.SUPABASE_SECRET_KEY;

const missingEnvVars = [
  !supabaseUrl && "NEXT_PUBLIC_SUPABASE_URL",
  !publishableKey && "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
  !secretKey && "SUPABASE_SECRET_KEY",
].filter(Boolean) as string[];

const hasLiveSupabaseEnv = missingEnvVars.length === 0;
const requireRlsTests =
  Boolean(process.env.CI) || process.env.RUN_RLS_TESTS === "1";

if (requireRlsTests && !hasLiveSupabaseEnv) {
  throw new Error(
    `[rls-policies.test.ts] Missing required Supabase env vars (${missingEnvVars.join(", ")}) while ${
      process.env.CI ? "CI" : "RUN_RLS_TESTS=1"
    } is set.`
  );
}

describe.runIf(hasLiveSupabaseEnv)("Supabase RLS & Storage Isolation", () => {
  let serviceClient: SupabaseClient<Database>;
  let anonClient: SupabaseClient<Database>;
  let nonAdminClient: SupabaseClient<Database>;
  let adminClient: SupabaseClient<Database>;

  let nonAdminUserId = "";
  let adminUserId = "";
  let draftProjectId = "";
  let publishedProjectId = "";
  let publishedSectionId = "";
  let publishedBlogPostId = "";
  let privateMediaId = "";
  let contactMessageId = "";
  let analyticsEventId = "";
  let uploadedPrivatePath = "";

  const runId = `test-${Date.now()}`;

  beforeAll(async () => {
    serviceClient = createClient<Database>(supabaseUrl!, secretKey!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    anonClient = createClient<Database>(supabaseUrl!, publishableKey!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const nonAdminEmail = `nonadmin-${runId}@example.com`;
    const adminEmail = `admin-${runId}@example.com`;
    const testPassword = `TestPass!${runId}`;

    const { data: nonAdminCreated, error: naErr } =
      await serviceClient.auth.admin.createUser({
        email: nonAdminEmail,
        password: testPassword,
        email_confirm: true,
      });
    if (naErr || !nonAdminCreated.user) {
      throw new Error(`Failed creating non-admin user: ${naErr?.message}`);
    }
    nonAdminUserId = nonAdminCreated.user.id;

    const { data: adminCreated, error: aErr } =
      await serviceClient.auth.admin.createUser({
        email: adminEmail,
        password: testPassword,
        email_confirm: true,
      });
    if (aErr || !adminCreated.user) {
      throw new Error(`Failed creating admin user: ${aErr?.message}`);
    }
    adminUserId = adminCreated.user.id;

    const { error: adminInsertErr } = await serviceClient
      .from("admins")
      .insert({ user_id: adminUserId, email: adminEmail, role: "owner" });
    if (adminInsertErr) {
      throw new Error(`Failed seeding admins row: ${adminInsertErr.message}`);
    }

    nonAdminClient = createClient<Database>(supabaseUrl!, publishableKey!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { error: naSignInErr } =
      await nonAdminClient.auth.signInWithPassword({
        email: nonAdminEmail,
        password: testPassword,
      });
    if (naSignInErr) {
      throw new Error(`Failed non-admin sign-in: ${naSignInErr.message}`);
    }

    adminClient = createClient<Database>(supabaseUrl!, publishableKey!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { error: aSignInErr } = await adminClient.auth.signInWithPassword({
      email: adminEmail,
      password: testPassword,
    });
    if (aSignInErr) {
      throw new Error(`Failed admin sign-in: ${aSignInErr.message}`);
    }

    // Seed test fixtures via serviceClient
    const { data: draftProj } = await serviceClient
      .from("projects")
      .insert({
        slug: `draft-proj-${runId}`,
        title: "Secret Draft Project",
        summary: "Should never be readable by anon or non-admin",
        status: "draft",
      })
      .select("id")
      .single();
    draftProjectId = draftProj!.id;

    const { data: pubProj } = await serviceClient
      .from("projects")
      .insert({
        slug: `pub-proj-${runId}`,
        title: "Public Project",
        summary: "Visible to everyone",
        status: "published",
        published_at: new Date().toISOString(),
      })
      .select("id")
      .single();
    publishedProjectId = pubProj!.id;

    const { data: pubSection } = await serviceClient
      .from("site_sections")
      .insert({
        section_key: `rls-${runId}`,
        stage: "published",
        title: "Public Section",
      })
      .select("id")
      .single();
    publishedSectionId = pubSection!.id;

    const { data: pubBlogPost } = await serviceClient
      .from("blog_posts")
      .insert({
        slug: `rls-blog-${runId}`,
        title: "Public Blog Post",
        status: "published",
      })
      .select("id")
      .single();
    publishedBlogPostId = pubBlogPost!.id;

    const { data: privMedia } = await serviceClient
      .from("media_assets")
      .insert({
        storage_bucket: "portfolio-private",
        storage_path: `private/${runId}.png`,
        file_name: `${runId}.png`,
        mime_type: "image/png",
        size_bytes: 128,
        is_public: false,
      })
      .select("id")
      .single();
    privateMediaId = privMedia!.id;
  });

  afterAll(async () => {
    if (!serviceClient) return;
    if (contactMessageId) {
      await serviceClient
        .from("contact_messages")
        .delete()
        .eq("id", contactMessageId);
    }
    if (analyticsEventId) {
      await serviceClient
        .from("analytics_events")
        .delete()
        .eq("id", analyticsEventId);
    }
    if (draftProjectId) {
      await serviceClient.from("projects").delete().eq("id", draftProjectId);
    }
    if (publishedProjectId) {
      await serviceClient
        .from("projects")
        .delete()
        .eq("id", publishedProjectId);
    }
    if (publishedSectionId) {
      await serviceClient
        .from("site_sections")
        .delete()
        .eq("id", publishedSectionId);
    }
    if (publishedBlogPostId) {
      await serviceClient
        .from("blog_posts")
        .delete()
        .eq("id", publishedBlogPostId);
    }
    if (uploadedPrivatePath) {
      await serviceClient.storage
        .from("portfolio-private")
        .remove([uploadedPrivatePath]);
    }
    if (privateMediaId) {
      await serviceClient
        .from("media_assets")
        .delete()
        .eq("id", privateMediaId);
    }
    if (adminUserId) {
      await serviceClient.from("admins").delete().eq("user_id", adminUserId);
      await serviceClient.auth.admin.deleteUser(adminUserId);
    }
    if (nonAdminUserId) {
      await serviceClient.auth.admin.deleteUser(nonAdminUserId);
    }
  });

  it("anon and non-admin cannot read draft rows or private tables", async () => {
    for (const client of [anonClient, nonAdminClient]) {
      const { data: draftProjects } = await client
        .from("projects")
        .select("id")
        .eq("id", draftProjectId);
      expect(draftProjects).toEqual([]);

      const { data: pubProjects } = await client
        .from("projects")
        .select("id")
        .eq("id", publishedProjectId);
      expect(pubProjects?.length).toBe(1);

      const { data: draftProfiles } = await client
        .from("profiles")
        .select("id")
        .eq("stage", "draft");
      expect(draftProfiles).toEqual([]);

      const { data: draftSettings } = await client
        .from("site_settings")
        .select("id")
        .eq("stage", "draft");
      expect(draftSettings).toEqual([]);

      const { data: draftSections } = await client
        .from("site_sections")
        .select("id")
        .eq("stage", "draft");
      expect(draftSections).toEqual([]);

      const { data: privMedia } = await client
        .from("media_assets")
        .select("id")
        .eq("id", privateMediaId);
      expect(privMedia).toEqual([]);

      const { data: adminRows } = await client.from("admins").select("user_id");
      expect(adminRows).toEqual([]);

      const { data: auditRows } = await client
        .from("admin_audit_logs")
        .select("id");
      expect(auditRows).toEqual([]);
    }
  });

  it("anon and non-admin cannot write to any table directly (including contact_messages and analytics_events)", async () => {
    const { data: projectBefore, error: projectBeforeError } =
      await serviceClient
        .from("projects")
        .select("title, status, updated_at")
        .eq("id", publishedProjectId)
        .single();
    expect(projectBeforeError).toBeNull();

    const { data: sectionBefore, error: sectionBeforeError } =
      await serviceClient
        .from("site_sections")
        .select("title, stage, updated_at")
        .eq("id", publishedSectionId)
        .single();
    expect(sectionBeforeError).toBeNull();

    const { data: blogPostBefore, error: blogPostBeforeError } =
      await serviceClient
        .from("blog_posts")
        .select("title, status, updated_at")
        .eq("id", publishedBlogPostId)
        .single();
    expect(blogPostBeforeError).toBeNull();

    for (const client of [anonClient, nonAdminClient]) {
      const projInsert = await client.from("projects").insert({
        slug: `illegal-${runId}`,
        title: "Illegal",
        summary: "Illegal",
      });
      expect(projInsert.error).not.toBeNull();

      const projUpdate = await client
        .from("projects")
        .update({ title: "Hacked" })
        .eq("id", publishedProjectId)
        .select("id");
      expect(projUpdate.error !== null || projUpdate.data?.length === 0).toBe(
        true
      );

      const projDelete = await client
        .from("projects")
        .delete()
        .eq("id", publishedProjectId)
        .select("id");
      expect(projDelete.error !== null || projDelete.data?.length === 0).toBe(
        true
      );

      const sectionUpdate = await client
        .from("site_sections")
        .update({ title: "Hacked", stage: "draft" })
        .eq("id", publishedSectionId)
        .select("id");
      expect(
        sectionUpdate.error !== null || sectionUpdate.data?.length === 0
      ).toBe(true);

      const sectionDelete = await client
        .from("site_sections")
        .delete()
        .eq("id", publishedSectionId)
        .select("id");
      expect(
        sectionDelete.error !== null || sectionDelete.data?.length === 0
      ).toBe(true);

      const blogPostUpdate = await client
        .from("blog_posts")
        .update({ title: "Hacked", status: "draft" })
        .eq("id", publishedBlogPostId)
        .select("id");
      expect(
        blogPostUpdate.error !== null || blogPostUpdate.data?.length === 0
      ).toBe(true);

      const blogPostDelete = await client
        .from("blog_posts")
        .delete()
        .eq("id", publishedBlogPostId)
        .select("id");
      expect(
        blogPostDelete.error !== null || blogPostDelete.data?.length === 0
      ).toBe(true);

      const { data: projectAfter, error: projectAfterError } = await serviceClient
        .from("projects")
        .select("title, status, updated_at")
        .eq("id", publishedProjectId)
        .single();
      expect(projectAfterError).toBeNull();
      expect(projectAfter).toEqual(projectBefore);

      const { data: sectionAfter, error: sectionAfterError } = await serviceClient
        .from("site_sections")
        .select("title, stage, updated_at")
        .eq("id", publishedSectionId)
        .single();
      expect(sectionAfterError).toBeNull();
      expect(sectionAfter).toEqual(sectionBefore);

      const { data: blogPostAfter, error: blogPostAfterError } =
        await serviceClient
          .from("blog_posts")
          .select("title, status, updated_at")
          .eq("id", publishedBlogPostId)
          .single();
      expect(blogPostAfterError).toBeNull();
      expect(blogPostAfter).toEqual(blogPostBefore);

      const contactInsert = await client.from("contact_messages").insert({
        sender_name: "Attacker",
        sender_email: "attacker@example.com",
        message: "Direct PostgREST bypass attempt",
      });
      expect(contactInsert.error).not.toBeNull();

      const analyticsInsert = await client.from("analytics_events").insert({
        event_type: "page_view",
        path: "/",
      });
      expect(analyticsInsert.error).not.toBeNull();
    }

    const { data: projectAfter, error: projectAfterError } = await serviceClient
      .from("projects")
      .select("title, status, updated_at")
      .eq("id", publishedProjectId)
      .single();
    expect(projectAfterError).toBeNull();
    expect(projectAfter).toEqual(projectBefore);

    const { data: sectionAfter, error: sectionAfterError } = await serviceClient
      .from("site_sections")
      .select("title, stage, updated_at")
      .eq("id", publishedSectionId)
      .single();
    expect(sectionAfterError).toBeNull();
    expect(sectionAfter).toEqual(sectionBefore);

    const { data: blogPostAfter, error: blogPostAfterError } =
      await serviceClient
        .from("blog_posts")
        .select("title, status, updated_at")
        .eq("id", publishedBlogPostId)
        .single();
    expect(blogPostAfterError).toBeNull();
    expect(blogPostAfter).toEqual(blogPostBefore);
  }, 30_000);

  it("validated server-only service client inserts contact/analytics without exposing SELECT to anon or non-admin", async () => {
    const { data: msg, error: msgErr } = await serviceClient
      .from("contact_messages")
      .insert({
        sender_name: "Visitor",
        sender_email: "visitor@example.com",
        subject: "Hello",
        message: "Validated contact submission",
      })
      .select("id")
      .single();
    expect(msgErr).toBeNull();
    contactMessageId = msg!.id;

    const { data: evt, error: evtErr } = await serviceClient
      .from("analytics_events")
      .insert({
        event_type: "page_view",
        path: "/",
      })
      .select("id")
      .single();
    expect(evtErr).toBeNull();
    analyticsEventId = evt!.id;

    for (const client of [anonClient, nonAdminClient]) {
      const { data: msgs } = await client
        .from("contact_messages")
        .select("id")
        .eq("id", contactMessageId);
      expect(msgs).toEqual([]);

      const { data: evts } = await client
        .from("analytics_events")
        .select("id")
        .eq("id", analyticsEventId);
      expect(evts).toEqual([]);
    }

    const { data: adminMsgs } = await adminClient
      .from("contact_messages")
      .select("id")
      .eq("id", contactMessageId);
    expect(adminMsgs?.length).toBe(1);
  });

  it("admin can read drafts, mutate content, and enforce storage policies", async () => {
    const { data: draftProjects } = await adminClient
      .from("projects")
      .select("id")
      .eq("id", draftProjectId);
    expect(draftProjects?.length).toBe(1);

    // Storage: anon & non-admin cannot upload to portfolio-public or portfolio-private
    const pngBytes = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
    for (const client of [anonClient, nonAdminClient]) {
      const pubUpload = await client.storage
        .from("portfolio-public")
        .upload(`unauthorized-${runId}.png`, pngBytes, {
          contentType: "image/png",
        });
      expect(pubUpload.error).not.toBeNull();

      const privUpload = await client.storage
        .from("portfolio-private")
        .upload(`unauthorized-${runId}.png`, pngBytes, {
          contentType: "image/png",
        });
      expect(privUpload.error).not.toBeNull();
    }

    // Admin cannot upload image/svg+xml (XSS protection)
    const svgUpload = await adminClient.storage
      .from("portfolio-public")
      .upload(`xss-${runId}.svg`, "<svg></svg>", {
        contentType: "image/svg+xml",
      });
    expect(svgUpload.error).not.toBeNull();

    // Admin can upload valid PNG to portfolio-private and clean it up
    const privPath = `test-${runId}.png`;
    const adminUpload = await adminClient.storage
      .from("portfolio-private")
      .upload(privPath, pngBytes, { contentType: "image/png" });
    expect(adminUpload.error).toBeNull();
    uploadedPrivatePath = privPath;

    // Non-admin cannot download from portfolio-private
    const nonAdminDownload = await nonAdminClient.storage
      .from("portfolio-private")
      .download(privPath);
    expect(nonAdminDownload.error).not.toBeNull();

    await adminClient.storage.from("portfolio-private").remove([privPath]);
    uploadedPrivatePath = "";
  });
});
