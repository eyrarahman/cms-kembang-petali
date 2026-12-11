
"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/Button";
import { reviewCatalogOrder } from "./actions";

export function ReviewButtons({ id }: { id: string }) {
    const [state, action, pending] = useActionState(
        (_state: { error?: string }, form: FormData) => reviewCatalogOrder(id, form.get("decision")),
        {}
    );

    return (
        <form action={action} className="mt-4 flex flex-wrap items-center gap-2">
            <Button type="submit" name="decision" value="approved" disabled={pending} className="disabled:opacity-50">Approve</Button>
            <Button type="submit" name="decision" value="rejected" disabled={pending} variant="secondary" className="disabled:opacity-50">Reject</Button>
            {state.error && <p role="alert" className="text-sm text-rose-700">{state.error}</p>}
        </form>
    );
}
