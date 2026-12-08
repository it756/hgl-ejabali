"use client"
import { Button } from '@/components/atoms/Button/Button';
import { Modal } from '@/components/molecules/Modal/Modal';
import { ReportSellerForm } from '@/components/molecules/ReportSellerForm/ReportSellerForm';
import { SellerDTO } from "@mercurjs/types"
import { format } from "date-fns"
import { useState } from "react"

export const SellerFooter = ({ seller }: { seller: SellerDTO }) => {
  const [openModal, setOpenModal] = useState(false)
  return (
    <div className="mt-4 flex items-center justify-between gap-4">
      <p className="label-md text-secondary">
        {seller.created_at && `Selling since ${format(new Date(seller.created_at), "MMMM yyyy")}`}
      </p>
      <Button
        variant="text"
        onClick={() => setOpenModal(true)}
      >
        Report seller
      </Button>
      {openModal && (
        <Modal heading="Report seller" onClose={() => setOpenModal(false)}>
          <ReportSellerForm onClose={() => setOpenModal(false)} />
        </Modal>
      )}
    </div>
  )
}