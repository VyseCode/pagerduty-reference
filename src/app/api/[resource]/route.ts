import { z } from "zod";
import { connectToDatabase } from "@/lib/db";
import {
  createResource,
  deleteResource,
  getResourceDetail,
  listResource,
  OperationError,
  performAlertAction,
  performIncidentAction,
  updateResource,
} from "@/lib/services/operations";
import { resourceNameSchema } from "@/lib/schemas";

export const runtime = "nodejs";

type RouteContext = { params: Promise<{ resource: string }> };

function errorResponse(error: unknown) {
  if (error instanceof z.ZodError) {
    return Response.json(
      { error: "Please check the submitted fields.", issues: error.issues },
      { status: 400 },
    );
  }
  if (error instanceof OperationError) {
    return Response.json({ error: error.message }, { status: error.status });
  }
  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === 11000
  ) {
    return Response.json({ error: "A record with that identifier already exists." }, { status: 409 });
  }
  console.error("PagerDuty Reference API error:", error);
  return Response.json({ error: "The request could not be completed." }, { status: 500 });
}

async function getResource(context: RouteContext, request: Request) {
  try {
    const { resource: rawResource } = await context.params;
    const resource = resourceNameSchema.parse(rawResource);
    await connectToDatabase();
    const url = new URL(request.url);
    const id = url.searchParams.get("id");
    const data =
      id && resource !== "analytics"
        ? await getResourceDetail(resource, id)
        : await listResource(resource, url.searchParams);
    return Response.json(data);
  } catch (error) {
    return errorResponse(error);
  }
}

async function createResourceRoute(context: RouteContext, request: Request) {
  try {
    const { resource: rawResource } = await context.params;
    const resource = resourceNameSchema.parse(rawResource);
    await connectToDatabase();
    const input = await request.json();
    const data = await createResource(resource, input);
    return Response.json(data, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}

async function updateResourceRoute(context: RouteContext, request: Request) {
  try {
    const { resource: rawResource } = await context.params;
    const resource = resourceNameSchema.parse(rawResource);
    await connectToDatabase();
    const input: unknown = await request.json();
    if (resource === "incidents") {
      return Response.json(await performIncidentAction(input));
    }
    if (resource === "alerts") {
      return Response.json(await performAlertAction(input));
    }
    if (typeof input !== "object" || input === null || !("id" in input)) {
      throw new OperationError("An item id is required.", 400);
    }
    const { id, ...record } = input as Record<string, unknown> & { id: string };
    if (typeof id !== "string" || !id.trim()) {
      throw new OperationError("An item id is required.", 400);
    }
    const result = await updateResource(resource, id, record);
    if (!result) throw new OperationError("Record not found.", 404);
    return Response.json(result);
  } catch (error) {
    return errorResponse(error);
  }
}

async function removeResource(context: RouteContext, request: Request) {
  try {
    const { resource: rawResource } = await context.params;
    const resource = resourceNameSchema.parse(rawResource);
    await connectToDatabase();
    const id = new URL(request.url).searchParams.get("id");
    if (!id) throw new OperationError("An item id is required.", 400);
    return Response.json(await deleteResource(resource, id));
  } catch (error) {
    return errorResponse(error);
  }
}

export function GET(request: Request, context: RouteContext) {
  return getResource(context, request);
}

export function POST(request: Request, context: RouteContext) {
  return createResourceRoute(context, request);
}

export function PATCH(request: Request, context: RouteContext) {
  return updateResourceRoute(context, request);
}

export function DELETE(request: Request, context: RouteContext) {
  return removeResource(context, request);
}
