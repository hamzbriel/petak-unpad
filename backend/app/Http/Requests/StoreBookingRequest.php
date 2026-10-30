<?php

namespace App\Http\Requests;

use App\Rules\Iso8601Timestamp;
use Illuminate\Foundation\Http\FormRequest;

class StoreBookingRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, array<int, mixed>>
     */
    public function rules(): array
    {
        return [
            'facility_id' => ['required', 'uuid', 'exists:facilities,id'],
            'title' => ['required', 'string', 'min:3', 'max:150'],
            'organizer' => ['required', 'string', 'min:2', 'max:150'],
            'pic_name' => ['required', 'string', 'min:2', 'max:150'],
            'pic_campus_id' => ['required', 'string', 'min:4', 'max:32'],
            'participants' => ['required', 'integer', 'min:1'],
            'description' => ['nullable', 'string', 'max:3000'],
            'starts_at' => ['required', 'date', new Iso8601Timestamp],
            'ends_at' => ['required', 'date', new Iso8601Timestamp],
            'document' => ['required', 'file', 'mimes:pdf', 'mimetypes:application/pdf', 'max:10240'],
        ];
    }
}
